import React, { useState, useCallback, useMemo, useEffect, useRef } from 'react';
import type { ImageFile, ImageMetadata, EnhancedImageData, EditorialInfo, BatchImage, GeneratedImage, AppMode, QASession, Project } from './types';
import { enhanceImage, inpaintImage } from './services/geminiService';
import { runStreamingAnalysisForImage, runMetadataOnlyForImage } from './services/analysis';
// ImageGenerationPlayground removed; generation moved into Canvas
import { QASupport } from './components/support/QASupport';
import { CreativeCanvas } from './components/canvas/CreativeCanvas';
import { WarningIcon, UserIcon, PaintBrushIcon, QuestionMarkCircleIcon, BrandLogoIcon, AnalyzeLogoIcon, DashboardIcon } from './components/common/icons';
import { fileToBase64 } from './utils';
import { LoadingOverlay } from './components/common/LoadingOverlay';
import { Dashboard } from './components/dashboard/Dashboard';
import { ImageWorkspace } from './components/workspace/ImageWorkspace';
import { useTheme } from './contexts/ThemeContext';
import { useAuth } from './contexts/AuthContext';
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

  // Auth
  const { user, signOut } = useAuth();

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
      } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        // Next image
        e.preventDefault();
        const nextIndex = currentIndex < batch.length - 1 ? currentIndex + 1 : 0;
        setSelectedImageId(batch[nextIndex].id);
      }
    };

    window.addEventListener('keydown', handleKeyPress);
    return () => window.removeEventListener('keydown', handleKeyPress);
  }, [appMode, batch, selectedImageId]);

  // QA Support State - persisted across tab switches
  const [qaSessions, setQaSessions] = useState<QASession[]>([]);

  // Chat Widget State (for canvas mode)
  const [isChatWidgetOpen, setIsChatWidgetOpen] = useState(false);

  // Shared State
  const [isUploading, setIsUploading] = useState(false);
  const [isEnhancing, setIsEnhancing] = useState(false);
  const [isApplyingInpainting, setIsApplyingInpainting] = useState(false);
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

      switch (e.key) {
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

  // Auto-close chat widget when switching to QA mode
  useEffect(() => {
    if (appMode === 'qa' && isChatWidgetOpen) {
      setIsChatWidgetOpen(false);
    }
  }, [appMode, isChatWidgetOpen]);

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
  // Only block UI for uploads, not batch processing (which runs in background)
  const isGlobalLoading = isUploading;
  const anyActionInProgress = isGlobalLoading || isProcessingBatch;

  const updateBatchImage = useCallback((id: string, updates: Partial<BatchImage>) => {
    updateActiveBatch(currentBatch =>
      currentBatch.map(image =>
        image.id === id ? { ...image, ...updates } : image
      )
    );
  }, [updateActiveBatch]);


  const handleImageUpload = useCallback(async (files: File[], projectName?: string) => {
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
        createdAt: new Date(),
      };
      newBatchImages.push(newImage);
    }

    // If projectName is provided, always create a new project with that name
    // Otherwise, add to existing project or create default project
    if (projectName && projectName.trim() !== '') {
      const newProject: Project = {
        id: crypto.randomUUID(),
        name: projectName.trim(),
        createdAt: new Date(),
        updatedAt: new Date(),
        batch: newBatchImages,
      };
      setProjects(prev => [...prev, newProject]);
      setActiveProjectId(newProject.id);
    } else if (!activeProjectId) {
      // No project name provided and no active project - create default project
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
      // No project name provided but active project exists - add to existing project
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


  const reset = () => {
    if (!activeProjectId) return;

    updateActiveBatch(() => []);
    setSelectedImageId(null);
    setError(null);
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
            createdAt: new Date(),
          };
          newBatchImages.push(newImage);
        } catch (fileError) {
          console.error(`Failed to process additional file ${file.name}:`, fileError);
          throw new Error(`Failed to process file "${file.name}": ${fileError instanceof Error ? fileError.message : 'Unknown error'}`);
        }
      }

      updateActiveBatch(currentBatch => [...currentBatch, ...newBatchImages]);

      // Always switch to the first of the newly added images
      if (newBatchImages.length > 0) {
        setSelectedImageId(newBatchImages[0].id);
      }
    } catch (error) {
      console.error('Error adding more images:', error);
      throw error;
    }
  }, [selectedImageId, updateActiveBatch]);

  const handleNavigation = useCallback(
    (mode: AppMode) => {
      setAppMode(mode);
      if (isMobile) setIsMobileSidebarOpen(false);
    },
    [isMobile]
  );

  const navigationGroups = useMemo(
    () => [
      {
        id: 'primary',
        items: [
          {
            id: 'dashboard',
            label: 'Dashboard',
            icon: DashboardIcon,
            mode: 'dashboard' as AppMode,
            shortcut: '⌘1',
          },
        ],
      },
      {
        id: 'workspace',
        label: 'Workspace',
        items: [
          {
            id: 'canvas',
            label: 'Canvas',
            icon: PaintBrushIcon,
            mode: 'canvas' as AppMode,
            shortcut: '⌘2',
          },
          {
            id: 'workspace',
            label: 'Workspace',
            icon: AnalyzeLogoIcon,
            mode: 'workspace' as AppMode,
            shortcut: '⌘3',
          },
        ],
      },
      {
        id: 'support',
        items: [
          {
            id: 'qa',
            label: 'Support',
            icon: QuestionMarkCircleIcon,
            mode: 'qa' as AppMode,
            shortcut: '⌘4',
          },
        ],
      },
    ],
    []
  );

  const sidebarBackgroundClass = isDark
    ? 'bg-slate-950/90 border-slate-800/60'
    : 'bg-white/95 border-slate-200/70';

  const headerBackgroundClass = isDark
    ? 'bg-slate-950/90 border-slate-800/50'
    : 'bg-white/90 border-slate-200/70';

  const navButtonBaseClass = isDark
    ? 'text-slate-300 hover:text-white hover:bg-white/5'
    : 'text-slate-700 hover:text-slate-900 hover:bg-slate-100';

  const navButtonActiveClass =
    'bg-gradient-to-r from-indigo-500 to-purple-500 text-white shadow-[0_12px_30px_rgba(79,70,229,0.35)]';

  const navSectionLabelClass = isDark ? 'text-slate-500' : 'text-slate-400';

  const renderNavButton = (item: {
    id: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    mode: AppMode;
    shortcut: string;
  }) => {
    const Icon = item.icon;
    const isActive = appMode === item.mode;

    return (
      <button
        key={item.id}
        onClick={() => handleNavigation(item.mode)}
        className={`group relative w-full flex items-center gap-3 px-3 py-2.5 rounded-xl font-medium transition-all ${isActive ? navButtonActiveClass : navButtonBaseClass
          }`}
        title={item.label}
      >
        <Icon className="w-5 h-5 flex-shrink-0" />
        <span
          className={`transition-all duration-300 overflow-hidden whitespace-nowrap ${isSidebarExpanded || isMobile ? 'max-w-[220px] opacity-100' : 'max-w-0 opacity-0'
            }`}
        >
          {item.label}
        </span>
        {!isSidebarExpanded && !isMobile && (
          <div className="absolute left-full ml-2 px-2 py-1 bg-slate-900 text-white text-xs rounded opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap z-50">
            {item.label}{' '}
            <span className="text-slate-400 ml-1">{item.shortcut}</span>
          </div>
        )}
      </button>
    );
  };

  const renderContent = () => {
    return (
      <>
        {/* Dashboard - Keep mounted to preserve state */}
        <div style={{ display: appMode === 'dashboard' ? 'block' : 'none' }}>
          <Dashboard
            batch={batch}
            projects={projects}
            activeProjectId={activeProjectId}
            onNavigate={(m) => setAppMode(m as AppMode)}
            onCreateProject={() => createProject()}
            onSwitchProject={setActiveProjectId}
            onRenameProject={renameProject}
            onDeleteProject={deleteProject}
          />
        </div>

        {/* Canvas - Keep mounted to preserve imageData in React state */}
        <div style={{ display: appMode === 'canvas' ? 'block' : 'none', width: '100%', height: '100%' }}>
          <CreativeCanvas
            onError={setError}
            qaSessions={qaSessions}
            onQASessionsChange={setQaSessions}
            isChatWidgetOpen={isChatWidgetOpen}
            onChatWidgetToggle={() => setIsChatWidgetOpen(!isChatWidgetOpen)}
          />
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
            onImageSelect={(id) => setSelectedImageId(id)}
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
        className={`fixed left-0 top-16 h-[calc(100vh-4rem)] backdrop-blur-xl border-r z-40 transition-all duration-300 ${sidebarBackgroundClass} ${isMobile
          ? `w-64 ${isMobileSidebarOpen ? 'translate-x-0' : '-translate-x-full'}`
          : isSidebarExpanded
            ? 'w-64'
            : 'w-16'
          }`}
        onMouseEnter={() => !isMobile && setIsSidebarExpanded(true)}
        onMouseLeave={() => !isMobile && setIsSidebarExpanded(false)}
      >
        <div className="flex flex-col h-full py-4">
          <nav className="flex-1 flex flex-col gap-6 px-2">
            {navigationGroups.map((group) => (
              <div key={group.id} className={group.id === 'support' ? 'mt-auto space-y-2' : 'space-y-2'}>
                {group.label && (
                  <div
                    className={`text-xs font-semibold px-2 transition-all duration-300 ${navSectionLabelClass} ${isSidebarExpanded || isMobile ? 'opacity-100' : 'opacity-0'
                      }`}
                  >
                    {group.label.toUpperCase()}
                  </div>
                )}
                <div className="space-y-2">{group.items.map(renderNavButton)}</div>
              </div>
            ))}
          </nav>
        </div>
      </aside>

      {/* Top Header Bar - Full Width */}
      <header
        className={`fixed top-0 left-0 right-0 h-16 backdrop-blur-xl border-b z-50 transition-all duration-300 ${isDark
          ? 'bg-slate-950/80 border-white/5 shadow-[0_1px_0_0_rgba(255,255,255,0.05)]'
          : 'bg-white/80 border-slate-200/60 shadow-sm'
          }`}
      >
        <div className="h-full w-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          {/* Mobile Hamburger Menu + Brand Logo */}
          <div className="flex items-center gap-4">
            {/* Hamburger Menu for Mobile */}
            {isMobile && (
              <button
                onClick={() => setIsMobileSidebarOpen(!isMobileSidebarOpen)}
                className={`p-2 rounded-lg transition-colors ${isDark ? 'hover:bg-white/5 text-slate-400 hover:text-white' : 'hover:bg-slate-100 text-slate-600 hover:text-slate-900'}`}
                aria-label="Toggle menu"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  {isMobileSidebarOpen ? (
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  ) : (
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                  )}
                </svg>
              </button>
            )}

            {/* Brand Logo and Name */}
            <div className="flex items-center gap-3 group cursor-pointer" onClick={() => setAppMode('dashboard')}>
              <div className="relative">
                <div className="absolute inset-0 bg-indigo-500/20 rounded-xl blur-lg group-hover:bg-indigo-500/30 transition-all duration-500" />
                <div className="relative w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-600 via-purple-600 to-indigo-600 bg-[length:200%_200%] animate-gradient-xy flex items-center justify-center shadow-lg shadow-indigo-500/20 border border-white/10 group-hover:scale-105 transition-transform duration-300">
                  <BrandLogoIcon className="w-5 h-5 text-white" />
                </div>
              </div>
              <div className="space-y-0.5">
                <p className={`text-lg font-bold tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  Stokkie
                  <span className={`font-normal text-base opacity-60 ml-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Studio</span>
                </p>
                <div className="flex items-center gap-1.5">
                  <span className={`w-1 h-1 rounded-full ${isDark ? 'bg-emerald-400' : 'bg-emerald-500'}`} />
                  <p className={`text-xs font-bold tracking-[0.15em] uppercase ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>
                    Beta
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Right Side Items */}
          <div className="flex items-center gap-3 sm:gap-4">
            {/* Credits Display */}
            <button
              onClick={() => setShowPricingModal(true)}
              className={`hidden sm:flex items-center gap-2.5 px-3 py-1.5 rounded-full text-sm font-semibold border transition-all duration-300 group ${credits < 1
                ? isDark
                  ? 'bg-amber-500/10 border-amber-500/20 text-amber-200 hover:bg-amber-500/20'
                  : 'bg-amber-50 border-amber-200 text-amber-700 hover:bg-amber-100'
                : isDark
                  ? 'bg-slate-900/40 border-slate-800 text-slate-300 hover:border-indigo-500/50 hover:bg-slate-800/60 hover:text-white hover:shadow-[0_0_15px_-3px_rgba(99,102,241,0.15)]'
                  : 'bg-white border-slate-200 text-slate-600 hover:border-indigo-300 hover:text-indigo-600 hover:shadow-sm'
                }`}
            >
              <div className={`p-1 rounded-full ${credits < 1 ? 'bg-amber-500/20' : isDark ? 'bg-slate-800 group-hover:bg-indigo-500/20' : 'bg-slate-100 group-hover:bg-indigo-50'}`}>
                <svg className={`w-3 h-3 ${credits < 1 ? 'text-amber-400' : isDark ? 'text-indigo-400' : 'text-indigo-500'}`} viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
                </svg>
              </div>
              <span className="tabular-nums">{credits.toFixed(2)}</span>
            </button>

            <div className={`h-6 w-px mx-1 hidden sm:block ${isDark ? 'bg-slate-800' : 'bg-slate-200'}`} />

            {/* Theme Switcher */}
            <button
              onClick={toggleTheme}
              className={`relative p-2 rounded-full transition-all duration-300 ${isDark
                ? 'text-slate-400 hover:text-yellow-300 hover:bg-yellow-400/10'
                : 'text-slate-500 hover:text-indigo-600 hover:bg-indigo-50'
                }`}
              title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            >
              {isDark ? (
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="5" />
                  <line x1="12" y1="1" x2="12" y2="3" />
                  <line x1="12" y1="21" x2="12" y2="23" />
                  <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
                  <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
                  <line x1="1" y1="12" x2="3" y2="12" />
                  <line x1="21" y1="12" x2="23" y2="12" />
                  <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
                  <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
                </svg>
              ) : (
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                </svg>
              )}
            </button>

            {/* User Profile */}
            <div className="relative">
              <button
                onClick={() => setShowUserMenu(!showUserMenu)}
                className={`flex items-center gap-3 pl-1 pr-1.5 py-1 rounded-full border transition-all duration-300 ${isDark
                  ? 'bg-slate-900/40 border-slate-800 hover:border-slate-700 hover:bg-slate-800/60'
                  : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                  }`}
              >
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shadow-inner ring-2 ring-white/10 overflow-hidden">
                  {user?.user_metadata?.avatar_url ? (
                    <img
                      src={user.user_metadata.avatar_url}
                      alt="Profile"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <UserIcon className="w-4 h-4 text-white" />
                  )}
                </div>
                <div className="text-left hidden md:block">
                  <p className={`text-sm font-semibold leading-none mb-0.5 ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>
                    {user?.user_metadata?.full_name || user?.user_metadata?.name || 'Stokkie User'}
                  </p>
                  <p className={`text-xs font-medium ${isDark ? 'text-indigo-400' : 'text-indigo-600'}`}>PRO Plan</p>
                </div>
                <svg className={`w-3 h-3 ml-1 transition-transform duration-300 ${showUserMenu ? 'rotate-180' : ''} ${isDark ? 'text-slate-500' : 'text-slate-400'}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <path d="M6 9l6 6 6-6" />
                </svg>
              </button>

              {/* User Dropdown Menu */}
              {showUserMenu && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setShowUserMenu(false)}
                  />
                  <div className={`absolute right-0 top-full mt-3 w-64 rounded-2xl shadow-2xl overflow-hidden z-50 border backdrop-blur-xl animate-in fade-in zoom-in-95 duration-200 ${isDark ? 'bg-slate-900/95 border-slate-800' : 'bg-white/95 border-slate-200'}`}>
                    <div className="p-4 bg-gradient-to-br from-indigo-600/10 via-purple-600/10 to-transparent">
                      <div className="flex items-center gap-3 mb-3">
                        <div className="w-12 h-12 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shadow-lg text-white overflow-hidden">
                          {user?.user_metadata?.avatar_url ? (
                            <img
                              src={user.user_metadata.avatar_url}
                              alt="Profile"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <UserIcon className="w-6 h-6" />
                          )}
                        </div>
                        <div>
                          <p className={`text-sm font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                            {user?.user_metadata?.full_name || user?.user_metadata?.name || 'Stokkie User'}
                          </p>
                          <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                            {user?.email || 'user@stokkie.app'}
                          </p>
                        </div>
                      </div>
                      <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border ${isDark ? 'bg-indigo-500/20 border-indigo-500/30 text-indigo-300' : 'bg-indigo-50 border-indigo-200 text-indigo-700'}`}>
                        <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-pulse" />
                        Professional Plan
                      </div>
                    </div>

                    <div className="p-2 space-y-1">
                      <button className={`group w-full px-3 py-2.5 rounded-xl text-left text-sm transition-all flex items-center gap-3 ${isDark ? 'text-slate-300 hover:bg-white/5 hover:text-white' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'}`}>
                        <UserIcon className={`w-4 h-4 transition-colors ${isDark ? 'text-slate-500 group-hover:text-indigo-400' : 'text-slate-400 group-hover:text-indigo-600'}`} />
                        <span className="font-medium">Profile Settings</span>
                      </button>
                      <button
                        onClick={() => {
                          setShowUserMenu(false);
                          setShowPricingModal(true);
                        }}
                        className={`group w-full px-3 py-2.5 rounded-xl text-left text-sm transition-all flex items-center gap-3 ${isDark ? 'text-slate-300 hover:bg-white/5 hover:text-white' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'}`}
                      >
                        <svg className={`w-4 h-4 transition-colors ${isDark ? 'text-slate-500 group-hover:text-indigo-400' : 'text-slate-400 group-hover:text-indigo-600'}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                          <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                        </svg>
                        <span className="font-medium">Billing & Pricing</span>
                      </button>

                      <div className={`my-1 border-t ${isDark ? 'border-slate-800' : 'border-slate-100'}`} />

                      <button
                        onClick={async () => {
                          setShowUserMenu(false);
                          await signOut();
                        }}
                        className={`group w-full px-3 py-2.5 rounded-xl text-left text-sm transition-all flex items-center gap-3 ${isDark ? 'text-slate-400 hover:bg-red-500/10 hover:text-red-400' : 'text-slate-500 hover:bg-red-50 hover:text-red-600'}`}
                      >
                        <svg className="w-4 h-4 transition-colors" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                          <polyline points="16 17 21 12 16 7" />
                          <line x1="21" y1="12" x2="9" y2="12" />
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
