import React, { useState, useCallback, useMemo, useEffect, useRef } from 'react';
import type { ImageFile, ImageMetadata, EnhancedImageData, EditorialInfo, BatchImage, ColorAdjustments, GeneratedImage, AppMode, QASession, Project } from './types';
import { enhanceImage, inpaintImage } from './services/geminiService';
import { runStreamingAnalysisForImage, runMetadataOnlyForImage } from './services/analysis';
// ImageGenerationPlayground removed; generation moved into Canvas
import { QASupport } from './components/support/QASupport';
import { CreativeCanvas } from './components/canvas/CreativeCanvas';
import { UploadIcon, WarningIcon, PhotoIcon, UserIcon, PaintBrushIcon, QuestionMarkCircleIcon, BrandLogoIcon, AnalyzeLogoIcon } from './components/common/icons';
import { DEFAULT_ADJUSTMENTS } from './constants';
import { fileToBase64 } from './utils';
import { LoadingOverlay } from './components/common/LoadingOverlay';
import { Dashboard } from './components/dashboard/Dashboard';
import { ImageWorkspace } from './components/workspace/ImageWorkspace';
import { useTheme } from './contexts/ThemeContext';
import { getComponentStyles } from './constants/design-system';
import { PricingModal } from './components/pricing/PricingModal';
import { loadWorkspaceFromIDB, saveWorkspaceToIDB, clearWorkspaceFromIDB } from './utils/workspacePersistence';
import { deleteImageFromIDB } from './utils/idb';

// --- Sub-components --- (moved to separate files)


// --- Main App Component ---

// moved to services/analysis

export default function App() {
  // Theme
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';
  const styles = getComponentStyles(theme);
  
  // App Mode State
  const [appMode, setAppMode] = useState<AppMode>('dashboard' as AppMode);
  
  // Project & Upload Mode State
  const [projects, setProjects] = useState<Project[]>([]);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [selectedImageId, setSelectedImageId] = useState<string | null>(null);
  const [isWorkspaceHydrated, setIsWorkspaceHydrated] = useState(false);
  const [processingProjectId, setProcessingProjectId] = useState<string | null>(null);

  // Derived state: Get active project and its batch
  const activeProject = useMemo(() =>
    projects.find(p => p.id === activeProjectId) || null,
    [projects, activeProjectId]
  );
  const batch = useMemo(() => activeProject?.batch || [], [activeProject]);

  // Derived: Only show processing state if the current project is being processed
  const isProcessingBatch = useMemo(() =>
    processingProjectId === activeProjectId,
    [processingProjectId, activeProjectId]
  );

  // Helper function to update active project's batch
  const updateActiveBatch = useCallback((updater: (prevBatch: BatchImage[]) => BatchImage[]) => {
    if (!activeProjectId) return;

    setProjects(prevProjects =>
      prevProjects.map(project =>
        project.id === activeProjectId
          ? { ...project, batch: updater(project.batch), updatedAt: new Date() }
          : project
      )
    );
  }, [activeProjectId]);

  // Project management functions
  const createProject = useCallback((name: string = 'New Project') => {
    const newProject: Project = {
      id: crypto.randomUUID(),
      name,
      createdAt: new Date(),
      updatedAt: new Date(),
      batch: [],
      color: undefined
    };
    setProjects(prev => [...prev, newProject]);
    setActiveProjectId(newProject.id);
    return newProject.id;
  }, []);

  const deleteProject = useCallback((projectId: string) => {
    setProjects(prev => prev.filter(p => p.id !== projectId));
    if (activeProjectId === projectId) {
      // Switch to another project or create a new one
      setProjects(prev => {
        if (prev.length > 0) {
          setActiveProjectId(prev[0].id);
        } else {
          // No projects left, create a default one
          const defaultProject: Project = {
            id: crypto.randomUUID(),
            name: 'My Project',
            createdAt: new Date(),
            updatedAt: new Date(),
            batch: [],
          };
          setActiveProjectId(defaultProject.id);
          return [defaultProject];
        }
        return prev;
      });
    }
  }, [activeProjectId]);

  const renameProject = useCallback((projectId: string, newName: string) => {
    setProjects(prev =>
      prev.map(p =>
        p.id === projectId
          ? { ...p, name: newName, updatedAt: new Date() }
          : p
      )
    );
  }, []);

  const switchProject = useCallback((projectId: string) => {
    setActiveProjectId(projectId);
    setSelectedImageId(null); // Clear selection when switching projects
    resetAllModes();
  }, []);

  // Keyboard Navigation for Images
  useEffect(() => {
    const handleKeyPress = (e: KeyboardEvent) => {
      // Only handle keyboard navigation in workspace mode with images
      if (appMode !== 'workspace' || batch.length === 0 || !selectedImageId) return;

      // Ignore if user is typing in an input/textarea
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        (e.target as HTMLElement).isContentEditable
      ) {
        return;
      }

      const currentIndex = batch.findIndex(img => img.id === selectedImageId);
      if (currentIndex === -1) return;

      if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        // Previous image
        e.preventDefault();
        const prevIndex = currentIndex > 0 ? currentIndex - 1 : batch.length - 1;
        setSelectedImageId(batch[prevIndex].id);
        resetAllModes();
      } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        // Next image
        e.preventDefault();
        const nextIndex = currentIndex < batch.length - 1 ? currentIndex + 1 : 0;
        setSelectedImageId(batch[nextIndex].id);
        resetAllModes();
      }
    };

    window.addEventListener('keydown', handleKeyPress);
    return () => window.removeEventListener('keydown', handleKeyPress);
  }, [appMode, batch, selectedImageId]);
  
  // Generation Mode State
  const [generatedImages, setGeneratedImages] = useState<GeneratedImage[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  
  // QA Support State - persisted across tab switches
  const [qaSessions, setQaSessions] = useState<QASession[]>([]);
  
  // Shared State
  const [isUploading, setIsUploading] = useState(false);
  const [isEnhancing, setIsEnhancing] = useState(false);
  const [isApplyingInpainting, setIsApplyingInpainting] = useState(false);
  const [isInpaintingMode, setIsInpaintingMode] = useState(false);
  const [isAnalysisMode, setIsAnalysisMode] = useState(false);
  const [isAIEditingMode, setIsAIEditingMode] = useState(false);
  const [brushSize, setBrushSize] = useState(40);
  const [globalLoadingMessage, setGlobalLoadingMessage] = useState('');
  const [error, setError] = useState<string | null>(null);
  // Batch processing progress tracking
  const [batchProgress, setBatchProgress] = useState({ current: 0, total: 0 });
  
  // Sidebar hover state
  const [isSidebarExpanded, setIsSidebarExpanded] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  // Header state
  const [credits, setCredits] = useState(0.99); // User credits
  const [showPricingModal, setShowPricingModal] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);

  // Detect mobile viewport
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  
  // Auto-dismiss global error messages after a short delay
  useEffect(() => {
    if (!error) return;
    const timer = setTimeout(() => setError(null), 6000);
    return () => clearTimeout(timer);
  }, [error]);

  // Close user menu on Escape key
  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showUserMenu) setShowUserMenu(false);
        if (isMobileSidebarOpen) setIsMobileSidebarOpen(false);
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [showUserMenu, isMobileSidebarOpen]);

  // Keyboard shortcuts for navigation (Cmd/Ctrl + 1-4)
  useEffect(() => {
    const handleKeyboardShortcuts = (e: KeyboardEvent) => {
      // Only trigger if Cmd (Mac) or Ctrl (Windows/Linux) is pressed
      if (!(e.metaKey || e.ctrlKey)) return;

      // Ignore if user is typing in an input/textarea
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        (e.target as HTMLElement).isContentEditable
      ) {
        return;
      }

      switch(e.key) {
        case '1':
          e.preventDefault();
          setAppMode('dashboard');
          break;
        case '2':
          e.preventDefault();
          setAppMode('canvas');
          break;
        case '3':
          e.preventDefault();
          setAppMode('workspace');
          break;
        case '4':
          e.preventDefault();
          setAppMode('qa');
          break;
      }
    };

    window.addEventListener('keydown', handleKeyboardShortcuts);
    return () => window.removeEventListener('keydown', handleKeyboardShortcuts);
  }, []);

  // Hydrate workspace state from IndexedDB on mount
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { projects: savedProjects, activeProjectId: savedActiveProjectId, selectedImageId: savedSelectedId } = await loadWorkspaceFromIDB();
        if (cancelled) return;

        // Load saved projects if they exist
        if (savedProjects && savedProjects.length > 0) {
          setProjects(savedProjects);
          setActiveProjectId(savedActiveProjectId);
          setSelectedImageId(savedSelectedId);
        }

        setIsWorkspaceHydrated(true);
      } catch (err) {
        console.error('Failed to hydrate workspace:', err);
        setIsWorkspaceHydrated(true); // Still set to true to allow fresh start
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  // Persist workspace state to IndexedDB on changes
  useEffect(() => {
    if (!isWorkspaceHydrated) return; // Guard against overwriting on mount

    if (projects.length === 0) {
      // Clear IDB when no projects exist
      clearWorkspaceFromIDB().catch(console.error);
      return;
    }

    // Show warning for large batches
    const totalImages = projects.reduce((sum, p) => sum + p.batch.length, 0);
    if (totalImages > 50) {
      console.warn(`Large workspace detected (${totalImages} images across ${projects.length} projects). This may cause storage issues.`);
    }

    saveWorkspaceToIDB(projects, activeProjectId, selectedImageId).catch(err => {
      console.error('Failed to persist workspace:', err);
      if (err.message?.includes('Storage full')) {
        setError('Storage full. Please remove some images and try again.');
      }
    });
  }, [projects, activeProjectId, selectedImageId, isWorkspaceHydrated]);
  
  const selectedImage = useMemo(() => batch.find(img => img.id === selectedImageId), [batch, selectedImageId]);
  const currentEnhancedData = useMemo(() => {
    if (selectedImage && selectedImage.historyIndex > -1) {
        return selectedImage.history[selectedImage.historyIndex];
    }
    return null;
  }, [selectedImage]);
  
  const canUndo = useMemo(() => selectedImage && selectedImage.historyIndex >= 0, [selectedImage]);
  const canRedo = useMemo(() => selectedImage && selectedImage.historyIndex < selectedImage.history.length - 1, [selectedImage]);
  
  // Only block UI for uploads, not batch processing (which runs in background)
  const isGlobalLoading = isUploading;
  const isWorkspaceLoading = (selectedImage?.status === 'processing' && !isProcessingBatch) || isEnhancing || isApplyingInpainting;
  const anyActionInProgress = isGlobalLoading || isWorkspaceLoading || isProcessingBatch;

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
      updateActiveBatch(currentBatch =>
          currentBatch.map(image =>
              image.id === id ? { ...image, ...updates } : image
          )
      );
  }, [updateActiveBatch]);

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

    // Ensure we have an active project, create one if needed
    if (!activeProjectId) {
      const newProject: Project = {
        id: crypto.randomUUID(),
        name: 'My Project',
        createdAt: new Date(),
        updatedAt: new Date(),
        batch: [batchImage],
      };
      setProjects([newProject]);
      setActiveProjectId(newProject.id);
    } else {
      // Add to current project's batch
      updateActiveBatch(prev => [batchImage, ...prev]);
    }

    setSelectedImageId(batchImage.id);
    setAppMode('workspace');

    // Activate AI editing mode
    setTimeout(() => {
      setIsAIEditingMode(true);
      setIsInpaintingMode(true);
    }, 100);
  }, [activeProjectId, updateActiveBatch]);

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

    // If no project exists, create one with the images
    if (!activeProjectId) {
      const newProject: Project = {
        id: crypto.randomUUID(),
        name: 'My Project',
        createdAt: new Date(),
        updatedAt: new Date(),
        batch: newBatchImages,
      };
      setProjects([newProject]);
      setActiveProjectId(newProject.id);
    } else {
      // Add to existing project
      updateActiveBatch(currentBatch => [...currentBatch, ...newBatchImages]);
    }

    if (!selectedImageId && newBatchImages.length > 0) {
        setSelectedImageId(newBatchImages[0].id);
    }
  }, [selectedImageId, activeProjectId, updateActiveBatch]);

  const handleAnalyzeRemaining = async () => {
    // Guard: Only process if we have an active project
    if (!activeProjectId || !activeProject) {
      console.warn('No active project selected');
      return;
    }

    setProcessingProjectId(activeProjectId);
    setError(null);

    // Explicitly get images from the active project only
    const currentProjectBatch = activeProject.batch;
    const imagesToProcess = currentProjectBatch.filter(img => img.status === 'idle');
    const total = imagesToProcess.length;

    console.log(`[Analyze Remaining] Processing ${total} images from project "${activeProject.name}" (ID: ${activeProjectId})`);

    if (total === 0) {
      setProcessingProjectId(null);
      return;
    }

    // Initialize progress
    setBatchProgress({ current: 0, total });
    setGlobalLoadingMessage(`Processing 0 of ${total} images...`);

    // Track completed images by ID for accurate progress
    const completedImageIds = new Set<string>();

    const updateProgress = (imageId: string) => {
      // Atomic update - only add if not already present
      if (!completedImageIds.has(imageId)) {
        completedImageIds.add(imageId);
        const current = completedImageIds.size;
        setBatchProgress({ current, total });
        setGlobalLoadingMessage(`Processing ${current} of ${total} images...`);
      }
    };

    // Process images concurrently for faster batch processing
    const batchPromises = imagesToProcess.map(async (image) => {
        try {
            await runStreamingAnalysisForImage(
                image,
                (updates) => updateBatchImage(image.id, updates)
            );
            // Mark as completed on success
            updateProgress(image.id);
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
            // Mark as completed even on error (to track progress)
            updateProgress(image.id);
        }
    });

    // Wait for all batch processing to complete
    await Promise.allSettled(batchPromises);

    setProcessingProjectId(null);
    setGlobalLoadingMessage('');
    setBatchProgress({ current: 0, total: 0 });
  };

  const handleAnalyzeRemainingMetadataOnly = async () => {
    // Guard: Only process if we have an active project
    if (!activeProjectId || !activeProject) {
      console.warn('No active project selected');
      return;
    }

    setProcessingProjectId(activeProjectId);
    setError(null);

    // Explicitly get images from the active project only
    const currentProjectBatch = activeProject.batch;
    const imagesToProcess = currentProjectBatch.filter(img => img.status === 'idle');
    const total = imagesToProcess.length;

    console.log(`[Analyze Remaining - Metadata Only] Processing ${total} images from project "${activeProject.name}" (ID: ${activeProjectId})`);

    if (total === 0) {
      setProcessingProjectId(null);
      return;
    }

    // Initialize progress
    setBatchProgress({ current: 0, total });
    setGlobalLoadingMessage(`Generating metadata for 0 of ${total} images...`);

    // Track completed images by ID for accurate progress
    const completedImageIds = new Set<string>();

    const updateProgress = (imageId: string) => {
      // Atomic update - only add if not already present
      if (!completedImageIds.has(imageId)) {
        completedImageIds.add(imageId);
        const current = completedImageIds.size;
        setBatchProgress({ current, total });
        setGlobalLoadingMessage(`Generating metadata for ${current} of ${total} images...`);
      }
    };

    // Process images concurrently for faster batch processing
    const batchPromises = imagesToProcess.map(async (image) => {
        try {
            await runMetadataOnlyForImage(
                image,
                (updates) => updateBatchImage(image.id, updates)
            );
            // Mark as completed on success
            updateProgress(image.id);
        } catch (err) {
            console.error(err);
            const errorMessage = err instanceof Error ? err.message : 'An unknown error occurred.';

            // Provide user-friendly error messages for content blocking
            let userFriendlyError = errorMessage;
            if (errorMessage.includes('CONTENT_BLOCKED_BY_SAFETY_FILTERS') ||
                errorMessage.includes('blocked') || errorMessage.includes('BLOCKED') ||
                errorMessage.includes('safety') || errorMessage.includes('SAFETY')) {
                userFriendlyError = '🚫 Metadata Generation Restricted: Platform safety policies prevent automatic metadata generation for this image.';
            }

            updateBatchImage(image.id, { status: 'error', error: userFriendlyError });
            // Mark as completed even on error (to track progress)
            updateProgress(image.id);
        }
    });

    // Wait for all batch processing to complete
    await Promise.allSettled(batchPromises);

    setProcessingProjectId(null);
    setGlobalLoadingMessage('');
    setBatchProgress({ current: 0, total: 0 });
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

  // Handlers moved to UploadWorkspace component


  const reset = () => {
    if (!activeProjectId) return;

    updateActiveBatch(() => []);
    setSelectedImageId(null);
    setError(null);
    resetAllModes();
    // Clear persisted data immediately (no confirmation)
    clearWorkspaceFromIDB().catch(console.error);
  };

  const removeImage = (imageId: string) => {
    // Clean up from IndexedDB
    deleteImageFromIDB(imageId).catch(console.error);

    updateActiveBatch(currentBatch => {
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
    // Persistence happens via useEffect automatically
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
      
      updateActiveBatch(currentBatch => [...currentBatch, ...newBatchImages]);

      // If no image was selected, select the first new image
      if (!selectedImageId && newBatchImages.length > 0) {
        setSelectedImageId(newBatchImages[0].id);
        resetAllModes();
      }
    } catch (error) {
      console.error('Error adding more images:', error);
      throw error;
    }
  }, [selectedImageId, updateActiveBatch]);

  const renderContent = () => {
    return (
      <>
        {/* Dashboard - Keep mounted to preserve state */}
        <div style={{ display: appMode === 'dashboard' ? 'block' : 'none' }}>
          <Dashboard batch={batch} onNavigate={(m) => setAppMode(m as AppMode)} />
        </div>
        
        {/* Canvas - Keep mounted to preserve imageData in React state */}
        <div style={{ display: appMode === 'canvas' ? 'block' : 'none', width: '100%', height: '100%' }}>
          <CreativeCanvas onError={setError} />
        </div>
        
        {/* Workspace mode - Image analysis and enhancement */}
        {appMode === 'workspace' && (
          <ImageWorkspace
                                      batch={batch}
                                      selectedImageId={selectedImageId}
                                      isDark={isDark}
            isUploading={isUploading}
            isProcessingBatch={isProcessingBatch}
            batchProgress={batchProgress}
            globalLoadingMessage={globalLoadingMessage}
            isEnhancing={isEnhancing}
            isApplyingInpainting={isApplyingInpainting}
                                      anyActionInProgress={anyActionInProgress}
            projects={projects}
            activeProjectId={activeProjectId}
            onCreateProject={createProject}
            onSwitchProject={switchProject}
            onRenameProject={renameProject}
            onDeleteProject={deleteProject}
            onImageUpload={handleImageUpload}
            onAddMoreImages={addMoreImages}
                                      onAnalyzeRemaining={handleAnalyzeRemaining}
                                      onAnalyzeRemainingMetadataOnly={handleAnalyzeRemainingMetadataOnly}
                                      onReset={reset}
            onImageSelect={(id) => {
              setSelectedImageId(id);
              resetAllModes();
            }}
            onImageRemove={removeImage}
            onBatchImageUpdate={updateBatchImage}
            setIsUploading={setIsUploading}
            setIsEnhancing={setIsEnhancing}
            setIsApplyingInpainting={setIsApplyingInpainting}
            setError={setError}
          />
        )}
        
        {/* Generate mode removed; generation lives in Canvas */}
        {/* QA mode */}
        {appMode === 'qa' && (
          <QASupport onError={setError} sessions={qaSessions} onSessionsChange={setQaSessions} />
        )}
      </>
    );
  };

  // Cleanup blob URLs when images are removed or on unmount to prevent memory leaks
  const previousBlobUrlsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    // Get current blob URLs
    const currentBlobUrls = new Set(
      batch
        .map(img => img.file.previewUrl)
        .filter(url => url.startsWith('blob:'))
    );

    // Find URLs that were in previous batch but not in current (removed images)
    const removedUrls = new Set(
      [...previousBlobUrlsRef.current].filter(url => !currentBlobUrls.has(url))
    );

    // Revoke blob URLs for removed images
    removedUrls.forEach(url => {
      URL.revokeObjectURL(url);
    });

    // Update ref with current URLs
    previousBlobUrlsRef.current = currentBlobUrls;

    // Cleanup all remaining blob URLs on unmount
    return () => {
      currentBlobUrls.forEach(url => {
        URL.revokeObjectURL(url);
      });
    };
  }, [batch]); // Re-run when batch changes

  return (
    <div className={`min-h-screen antialiased flex ${isDark ? 'text-slate-200' : 'text-slate-900'}`}>
      {/* Blocking overlay only for uploads */}
      {isGlobalLoading && <LoadingOverlay message={globalLoadingMessage} />}

      {/* Mobile Sidebar Overlay */}
      {isMobile && isMobileSidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 backdrop-blur-sm"
          onClick={() => setIsMobileSidebarOpen(false)}
        />
      )}

      {/* Left Sidebar Navigation with Hover Expand - Below Header */}
      <aside
        className={`fixed left-0 top-16 h-[calc(100vh-4rem)] backdrop-blur-xl border-r z-40 transition-all duration-300 ${
          isDark ? 'bg-slate-950/95 border-slate-700/50' : 'bg-white/95 border-slate-300'
        } ${
          isMobile
            ? `w-64 ${isMobileSidebarOpen ? 'translate-x-0' : '-translate-x-full'}`
            : isSidebarExpanded ? 'w-64' : 'w-16'
        }`}
        onMouseEnter={() => !isMobile && setIsSidebarExpanded(true)}
        onMouseLeave={() => !isMobile && setIsSidebarExpanded(false)}
      >
        <div className="flex flex-col h-full">
          {/* Navigation Items */}
          <nav className="flex-1 py-4 flex flex-col">
            {/* Dashboard - Top */}
            <div className="space-y-1 px-2 mb-6">
              <button
                onClick={() => {
                  setAppMode('dashboard');
                  isMobile && setIsMobileSidebarOpen(false);
                }}
                className={`group relative w-full flex items-center gap-3 px-3 py-2.5 rounded-lg font-medium transition-all ${
                  appMode === 'dashboard'
                    ? 'bg-indigo-600 text-white shadow-md'
                    : isDark ? 'text-slate-300 hover:text-white hover:bg-slate-800' : 'text-slate-700 hover:text-slate-900 hover:bg-slate-200'
                }`}
                title="Dashboard"
              >
                <PhotoIcon className="w-5 h-5 flex-shrink-0" />
                <span className={`transition-all duration-300 overflow-hidden whitespace-nowrap ${
                  (isSidebarExpanded || isMobile) ? 'max-w-[200px] opacity-100' : 'max-w-0 opacity-0'
                }`}>
                  Dashboard
                </span>
                {/* Tooltip for collapsed state */}
                {!isSidebarExpanded && !isMobile && (
                  <div className="absolute left-full ml-2 px-2 py-1 bg-slate-900 text-white text-xs rounded opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap z-50">
                    Dashboard <span className="text-slate-400 ml-1">(⌘1)</span>
                  </div>
                )}
              </button>
            </div>

            {/* Workspace Section - Middle */}
            <div className="mb-6 flex-1">
              <div className={`text-xs font-semibold mb-2 px-4 transition-all duration-300 ${isDark ? 'text-slate-500' : 'text-slate-400'} ${(isSidebarExpanded || isMobile) ? 'opacity-100' : 'opacity-0'}`}>
                WORKSPACE
              </div>
              <div className="space-y-1 px-2">
                <button
                  onClick={() => {
                    setAppMode('canvas');
                    isMobile && setIsMobileSidebarOpen(false);
                  }}
                  className={`group relative w-full flex items-center gap-3 px-3 py-2.5 rounded-lg font-medium transition-all ${
                    appMode === 'canvas'
                      ? 'bg-indigo-600 text-white shadow-md'
                      : isDark ? 'text-slate-300 hover:text-white hover:bg-slate-800' : 'text-slate-700 hover:text-slate-900 hover:bg-slate-200'
                  }`}
                  title="Canvas"
                >
                  <PaintBrushIcon className="w-5 h-5 flex-shrink-0" />
                  <span className={`transition-all duration-300 overflow-hidden whitespace-nowrap ${
                    (isSidebarExpanded || isMobile) ? 'max-w-[200px] opacity-100' : 'max-w-0 opacity-0'
                  }`}>
                    Canvas
                  </span>
                  {/* Tooltip for collapsed state */}
                  {!isSidebarExpanded && !isMobile && (
                    <div className="absolute left-full ml-2 px-2 py-1 bg-slate-900 text-white text-xs rounded opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap z-50">
                      Canvas <span className="text-slate-400 ml-1">(⌘2)</span>
                    </div>
                  )}
                </button>

                <button
                  onClick={() => {
                    setAppMode('workspace');
                    isMobile && setIsMobileSidebarOpen(false);
                  }}
                  className={`group relative w-full flex items-center gap-3 px-3 py-2.5 rounded-lg font-medium transition-all ${
                    appMode === 'workspace'
                      ? 'bg-indigo-600 text-white shadow-md'
                      : isDark ? 'text-slate-300 hover:text-white hover:bg-slate-800' : 'text-slate-700 hover:text-slate-900 hover:bg-slate-200'
                  }`}
                  title="Workspace"
                >
                  <AnalyzeLogoIcon className="w-5 h-5 flex-shrink-0" />
                  <span className={`transition-all duration-300 overflow-hidden whitespace-nowrap ${
                    (isSidebarExpanded || isMobile) ? 'max-w-[200px] opacity-100' : 'max-w-0 opacity-0'
                  }`}>
                    Workspace
                  </span>
                  {/* Tooltip for collapsed state */}
                  {!isSidebarExpanded && !isMobile && (
                    <div className="absolute left-full ml-2 px-2 py-1 bg-slate-900 text-white text-xs rounded opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap z-50">
                      Workspace <span className="text-slate-400 ml-1">(⌘3)</span>
                    </div>
                  )}
                </button>
              </div>
            </div>

            {/* Support - Bottom */}
            <div className="space-y-1 px-2 mt-auto">
              <button
                onClick={() => {
                  setAppMode('qa');
                  isMobile && setIsMobileSidebarOpen(false);
                }}
                className={`group relative w-full flex items-center gap-3 px-3 py-2.5 rounded-lg font-medium transition-all ${
                  appMode === 'qa'
                    ? 'bg-indigo-600 text-white shadow-md'
                    : isDark ? 'text-slate-300 hover:text-white hover:bg-slate-800' : 'text-slate-700 hover:text-slate-900 hover:bg-slate-200'
                }`}
                title="Support"
              >
                <QuestionMarkCircleIcon className="w-5 h-5 flex-shrink-0" />
                <span className={`transition-all duration-300 overflow-hidden whitespace-nowrap ${
                  (isSidebarExpanded || isMobile) ? 'max-w-[200px] opacity-100' : 'max-w-0 opacity-0'
                }`}>
                  Support
                </span>
                {/* Tooltip for collapsed state */}
                {!isSidebarExpanded && !isMobile && (
                  <div className="absolute left-full ml-2 px-2 py-1 bg-slate-900 text-white text-xs rounded opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap z-50">
                    Support <span className="text-slate-400 ml-1">(⌘4)</span>
                  </div>
                )}
              </button>
            </div>
          </nav>
        </div>
      </aside>

      {/* Top Header Bar - Full Width */}
      <header className={`fixed top-0 left-0 right-0 h-16 backdrop-blur-xl border-b z-50 ${isDark ? 'bg-slate-950/95 border-slate-700/50' : 'bg-white/95 border-slate-300'}`}>
        <div className="h-full px-6 flex items-center justify-between gap-4">
          {/* Mobile Hamburger Menu + Brand Logo */}
          <div className="flex items-center gap-3">
            {/* Hamburger Menu for Mobile */}
            {isMobile && (
              <button
                onClick={() => setIsMobileSidebarOpen(!isMobileSidebarOpen)}
                className={`p-2 rounded-lg transition-colors ${isDark ? 'hover:bg-slate-800' : 'hover:bg-slate-200'}`}
                aria-label="Toggle menu"
              >
                <svg className={`w-6 h-6 ${isDark ? 'text-white' : 'text-slate-900'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  {isMobileSidebarOpen ? (
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  ) : (
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                  )}
                </svg>
              </button>
            )}

            {/* Brand Logo and Name */}
            <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-indigo-600 to-purple-600 flex items-center justify-center shadow-lg shadow-indigo-500/30">
              <BrandLogoIcon className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className={`text-lg font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>Stokkie</h1>
              <p className={`text-xs hidden sm:block ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>Where Intelligence meets Imagery</p>
            </div>
          </div>
          
          {/* Right Side Items */}
          <div className="flex items-center gap-4">
            {/* Credits Display - Click to view pricing */}
            <button
              onClick={() => setShowPricingModal(true)}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border transition-all hover:scale-105 ${
                credits < 1
                  ? 'bg-amber-500/10 border-amber-500/30 animate-pulse'
                  : isDark ? 'bg-slate-800/50 border-slate-700/50 hover:border-indigo-500' : 'bg-slate-100 border-slate-300 hover:border-indigo-500'
              }`}
              title={`${credits.toFixed(2)} credits • ${Math.floor(credits * 100)} analyses remaining • Click to view pricing`}
            >
              <svg className="w-4 h-4 text-amber-500" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>
              </svg>
              <span className={`font-semibold ${credits < 1 ? 'text-amber-600' : isDark ? 'text-white' : 'text-slate-900'}`}>
                {credits.toFixed(2)}
              </span>
              {credits < 1 && (
                <span className="text-xs font-medium text-amber-600">Low</span>
              )}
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
                  <p className={`text-sm font-medium ${isDark ? 'text-white' : 'text-slate-900'}`}>Stokkie User</p>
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
                      <p className={`text-sm font-medium ${isDark ? 'text-white' : 'text-slate-900'}`}>Stokkie User</p>
              <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>user@stokkie.app</p>
                    </div>
                    <div className="py-2">
                      <button className={`group w-full px-4 py-2.5 text-left text-sm transition-all flex items-center gap-3 ${isDark ? 'text-slate-300 hover:bg-slate-700 hover:text-white' : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'}`}>
                        <UserIcon className={`w-4 h-4 transition-colors ${isDark ? 'text-slate-400 group-hover:text-indigo-400' : 'text-slate-500 group-hover:text-indigo-600'}`} />
                        <span className="font-medium">Profile Settings</span>
                      </button>
                      <button
                        onClick={() => {
                          setShowUserMenu(false);
                          setShowPricingModal(true);
                        }}
                        className={`group w-full px-4 py-2.5 text-left text-sm transition-all flex items-center gap-3 ${isDark ? 'text-slate-300 hover:bg-slate-700 hover:text-white' : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'}`}
                      >
                        <svg className={`w-4 h-4 transition-colors ${isDark ? 'text-slate-400 group-hover:text-indigo-400' : 'text-slate-500 group-hover:text-indigo-600'}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
                          <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
                        </svg>
                        <span className="font-medium">Billing & Pricing</span>
                      </button>
                      <div className={`mx-2 my-1 border-t ${isDark ? 'border-slate-700' : 'border-slate-200'}`}></div>
                      <button className={`group w-full px-4 py-2.5 text-left text-sm transition-all flex items-center gap-3 ${isDark ? 'text-slate-300 hover:bg-red-500/10 hover:text-red-400' : 'text-slate-700 hover:bg-red-50 hover:text-red-600'}`}>
                        <svg className={`w-4 h-4 transition-colors ${isDark ? 'text-slate-400 group-hover:text-red-400' : 'text-slate-500 group-hover:text-red-600'}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
                          <polyline points="16 17 21 12 16 7"/>
                          <line x1="21" y1="12" x2="9" y2="12"/>
                        </svg>
                        <span className="font-medium">Sign Out</span>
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
      <div className={`flex-1 ${isMobile ? 'ml-0' : 'ml-16'} pt-16`}>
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
                  © 2025 Stokkie. Empowering photographers worldwide.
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
      <PricingModal
        isOpen={showPricingModal}
        onClose={() => setShowPricingModal(false)}
        onPurchase={(creditAmount) => setCredits(credits + creditAmount)}
        isDark={isDark}
      />
    </div>
  );
}
