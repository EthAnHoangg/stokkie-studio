import React, { useMemo, useState, useEffect, useRef } from 'react';
import { kvGet, getManyImagesFromIDB } from '../../utils/idb';
import type { BatchImage, Project } from '../../types';
import { PhotoIcon, SparklesIcon, WarningIcon, CheckIcon, QuestionMarkCircleIcon, UploadIcon, SparklesPhotoIcon} from '../common/icons';
import { Card, SectionHeader } from '../common/ui/Card';
import { StatCard } from '../common/ui/StatCard';
import { ActivityTimeline } from './ActivityTimeline';
import { NavigationCard } from './NavigationCard';
import { ProjectSelector } from '../workspace/ProjectSelector';
import { useTheme } from '../../contexts/ThemeContext';

// TrendingUpIcon component
const TrendingUpIcon: React.FC<{className?: string}> = ({className}) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <polyline points="23 6 13.5 15.5 8.5 10.5 1 18" />
    <polyline points="17 6 23 6 23 12" />
  </svg>
);

// Helper functions for consistent canvas node filtering
const isCanvasImageNode = (node: any): boolean => {
  return node.type === 'image' && node.status === 'complete';
};

const isCanvasUploadNode = (node: any): boolean => {
  return !node.parentId && (node.type === 'image' || node.type === 'upload');
};

const isCanvasGeneratedNode = (node: any): boolean => {
  return ['generate', 'enhance', 'inpaint'].includes(node.type) || !!node.parentId;
};

const isCanvasNodeWithImage = (node: any): boolean => {
  return ['image', 'generate', 'enhance', 'inpaint', 'upload'].includes(node.type);
};

const arraysEqual = (a: any[] = [], b: any[] = []): boolean => {
  if (a.length !== b.length) return false;
  return JSON.stringify(a) === JSON.stringify(b);
};

const objectsEqual = (a: Record<string, string>, b: Record<string, string>): boolean => {
  const keysA = Object.keys(a).sort();
  const keysB = Object.keys(b).sort();
  if (keysA.length !== keysB.length) return false;
  return keysA.every((key) => a[key] === b[key]);
};

const syncArrayState = (
  nextValue: any[] | undefined,
  prevRef: React.MutableRefObject<string>,
  setter: React.Dispatch<React.SetStateAction<any[]>>
) => {
  const normalized = nextValue || [];
  const serialized = JSON.stringify(normalized);
  if (serialized === prevRef.current) return;
  prevRef.current = serialized;
  setter((prev) => (arraysEqual(prev, normalized) ? prev : normalized));
};

const syncObjectState = (
  nextValue: Record<string, string>,
  prevRef: React.MutableRefObject<string>,
  setter: React.Dispatch<React.SetStateAction<Record<string, string>>>
) => {
  const serialized = JSON.stringify(nextValue);
  if (serialized === prevRef.current) return;
  prevRef.current = serialized;
  setter((prev) => (objectsEqual(prev, nextValue) ? prev : nextValue));
};

interface RecentGeneratedItem {
  id: string;
  base64?: string;
  prompt?: string;
  source: 'canvas' | 'canvas-node';
  status: 'processing' | 'complete' | 'error' | 'idle';
}

interface CanvasHookResult {
  canvasNodes: any[];
  galleryImages: any[];
  nodeImageMap: Record<string, string>;
  galleryImageMap: Record<string, string>;
  canvasStats: {
    images: number;
    processing: number;
    errors: number;
    generated: number;
  };
  recentGenerated: RecentGeneratedItem[];
}

const useCanvasData = (): CanvasHookResult => {
  const [canvasNodes, setCanvasNodes] = useState<any[]>([]);
  const [galleryImages, setGalleryImages] = useState<any[]>([]);
  const [nodeImageMap, setNodeImageMap] = useState<Record<string, string>>({});
  const [galleryImageMap, setGalleryImageMap] = useState<Record<string, string>>({});

  const prevNodesRef = useRef<string>('');
  const prevGalleryRef = useRef<string>('');
  const prevNodeImageMapRef = useRef<string>('');
  const prevGalleryImageMapRef = useRef<string>('');

  useEffect(() => {
    let cancelled = false;
    let intervalId: NodeJS.Timeout | null = null;
    let retryCount = 0;
    const MAX_RETRIES = 3;

    const loadCanvasData = async () => {
      if (document.hidden) return;

      try {
        const [nodes, gallery] = await Promise.all([
          kvGet<any[]>('canvas-nodes'),
          kvGet<any[]>('canvas-gallery'),
        ]);

        if (cancelled) return;

        syncArrayState(nodes, prevNodesRef, setCanvasNodes);
        syncArrayState(gallery, prevGalleryRef, setGalleryImages);

        const nodeIds = (nodes || []).filter(isCanvasNodeWithImage).map((n: any) => n.id);
        const galleryIds = (gallery || []).map((g: any) => g.id);

        if (nodeIds.length === 0 && galleryIds.length === 0) {
          syncObjectState({}, prevNodeImageMapRef, setNodeImageMap);
          syncObjectState({}, prevGalleryImageMapRef, setGalleryImageMap);
          return;
        }

        const [nodeRecMap, galleryRecMap] = await Promise.all([
          getManyImagesFromIDB(nodeIds),
          getManyImagesFromIDB(galleryIds),
        ]);

        if (cancelled) return;

        const nodeMap: Record<string, string> = {};
        Object.keys(nodeRecMap).forEach((id) => {
          const rec = nodeRecMap[id];
          if (rec?.base64) nodeMap[id] = rec.base64;
        });

        const galMap: Record<string, string> = {};
        Object.keys(galleryRecMap).forEach((id) => {
          const rec = galleryRecMap[id];
          if (rec?.base64) galMap[id] = rec.base64;
        });

        syncObjectState(nodeMap, prevNodeImageMapRef, setNodeImageMap);
        syncObjectState(galMap, prevGalleryImageMapRef, setGalleryImageMap);

        retryCount = 0;
      } catch (err) {
        console.error('Failed to load canvas data:', err);
        retryCount += 1;
        if (retryCount >= MAX_RETRIES) {
          console.warn('Max retries reached for canvas data loading');
        }
      }
    };

    const handleVisibilityChange = () => {
      if (!document.hidden) {
        loadCanvasData();
      }
    };

    loadCanvasData();
    document.addEventListener('visibilitychange', handleVisibilityChange);
    intervalId = setInterval(loadCanvasData, 5000);

    return () => {
      cancelled = true;
      if (intervalId) clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  const canvasStats = useMemo(() => {
    const canvasImages = canvasNodes.filter(isCanvasImageNode).length;
    const canvasProcessing = canvasNodes.filter((n) => n.status === 'processing').length;
    const canvasErrors = canvasNodes.filter((n) => n.status === 'error').length;
    const canvasGallery = galleryImages.length;

    return {
      images: canvasImages,
      processing: canvasProcessing,
      errors: canvasErrors,
      generated: canvasGallery,
    };
  }, [canvasNodes, galleryImages]);

  const recentGenerated = useMemo<RecentGeneratedItem[]>(() => {
    const fromCanvasGallery = galleryImages.slice(0, 6).map((img: any) => ({
      id: img.id,
      base64: img.base64 || galleryImageMap[img.id],
      prompt: img.prompt,
      source: 'canvas' as const,
      status: 'complete' as const,
    }));

    const fromCanvasNodes = canvasNodes
      .filter(isCanvasGeneratedNode)
      .slice(0, 6)
      .map((n: any) => ({
        id: n.id,
        base64: n.imageData || nodeImageMap[n.id],
        prompt:
          n.prompt || (n.type === 'enhance' ? 'Enhancement' : n.type === 'inpaint' ? 'Inpaint' : 'Canvas Image'),
        source: 'canvas-node' as const,
        status: n.status as RecentGeneratedItem['status'],
      }));

    const merged = [...fromCanvasGallery, ...fromCanvasNodes];
    const seen = new Set<string>();
    const deduped: RecentGeneratedItem[] = [];

    merged.forEach((item) => {
      const key = item.base64 ? `base64:${item.base64}` : `id:${item.id}`;
      if (!seen.has(key)) {
        seen.add(key);
        deduped.push(item);
      }
    });

    return deduped.slice(0, 6);
  }, [galleryImages, canvasNodes, nodeImageMap, galleryImageMap]);

  return {
    canvasNodes,
    galleryImages,
    nodeImageMap,
    galleryImageMap,
    canvasStats,
    recentGenerated,
  };
};

interface DashboardProps {
  batch: BatchImage[];
  projects: Project[];
  activeProjectId: string | null;
  onNavigate?: (mode: 'dashboard' | 'canvas' | 'workspace' | 'qa') => void;
  onCreateProject: () => void;
  onSwitchProject: (projectId: string) => void;
  onRenameProject: (projectId: string, newName: string) => void;
  onDeleteProject: (projectId: string) => void;
}

export const Dashboard: React.FC<DashboardProps> = ({
  batch,
  projects,
  activeProjectId,
  onNavigate,
  onCreateProject,
  onSwitchProject,
  onRenameProject,
  onDeleteProject
}) => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const { canvasNodes, canvasStats, recentGenerated } = useCanvasData();

  // Project-specific stats (from batch - project-scoped)
  const projectStats = useMemo(() => {
    const total = batch.length;
    const processed = batch.filter(i => i.status === 'complete').length;
    const processing = batch.filter(i => i.status === 'processing').length;
    const pending = batch.filter(i => i.status === 'idle').length;
    const batchErrors = batch.filter(i => i.status === 'error').length;

    // Workflow-specific stats
    const fullAnalysis = batch.filter(i =>
      i.status === 'complete' && i.feedback && i.editorialInfo
    ).length;
    const quickMetadata = batch.filter(i =>
      i.status === 'complete' && i.metadata && !i.feedback && !i.editorialInfo
    ).length;
    const needsUpgrade = quickMetadata; // Quick metadata images that can be upgraded
    const enhanced = batch.filter(i => i.history && i.history.length > 0).length;

    // Calculate average commercial score
    const scoresArray = batch
      .filter(i => i.status === 'complete' && i.feedback)
      .map(i => {
        const match = i.feedback?.match(/Commercial Potential:\s*(\d+)\/5/i);
        return match ? parseInt(match[1]) : null;
      })
      .filter((score): score is number => score !== null);
    const avgCommercialScore = scoresArray.length > 0
      ? (scoresArray.reduce((a, b) => a + b, 0) / scoresArray.length).toFixed(1)
      : null;

    return {
      total,
      processed,
      processing,
      pending,
      errors: batchErrors,
      fullAnalysis,
      quickMetadata,
      needsUpgrade,
      enhanced,
      avgCommercialScore
    };
  }, [batch]);

  // Combined stats for display (project stats are primary, canvas shown separately where needed)
  const stats = useMemo(() => {
    return {
      ...projectStats,
      // Canvas stats are kept separate and shown in navigation cards, not mixed into project metrics
      canvasGenerated: canvasStats.generated
    };
  }, [projectStats, canvasStats]);

  // Recent uploads: project-specific batch images only (canvas uploads shown separately)
  const recentUploads = useMemo(() => {
    return batch.slice(0, 6);
  }, [batch]);
  const activeProject = useMemo(() =>
    projects.find(p => p.id === activeProjectId),
    [projects, activeProjectId]
  );

  // Unified activity timeline with enhanced metadata
  const activityItems = useMemo(() => {
    const allActivities: any[] = [];

    // Add recent uploads/analyzed images from batch
    batch.slice(0, 8).forEach(img => {
      // Extract commercial score
      const scoreMatch = img.feedback?.match(/Commercial Potential:\s*(\d+)\/5/i);
      const commercialScore = scoreMatch ? parseInt(scoreMatch[1]) : null;

      // Determine workflow type
      const workflowType = img.feedback && img.editorialInfo ? 'full' :
                          img.metadata && !img.feedback ? 'quick' : null;

      // Check if can upgrade (has quick metadata but not full analysis)
      const canUpgrade = img.status === 'complete' && img.metadata && !img.feedback && !img.editorialInfo;

      // Check if enhanced
      const isEnhanced = img.history && img.history.length > 0;

      allActivities.push({
        id: img.id,
        type: img.status === 'complete' && (img.feedback || img.metadata) ? 'analyze' : 'upload' as const,
        title: img.file.file.name,
        timestamp: 'Recently',
        thumbnail: img.file.base64 ? `data:${img.file.mimeType || 'image/png'};base64,${img.file.base64}` : img.file.previewUrl,
        status: img.status,
        projectName: activeProject?.name,
        workflowType,
        commercialScore,
        isEnhanced,
        canUpgrade,
        errorMessage: img.status === 'error' ? 'Analysis failed' : undefined
      });
    });

    // Add recent generations from canvas
    recentGenerated.slice(0, 4).forEach(img => {
      allActivities.push({
        id: img.id,
        type: img.source === 'canvas' ? 'generate' : 'enhance' as 'generate' | 'enhance',
        title: img.prompt || 'Canvas Image',
        timestamp: 'Recently',
        thumbnail: img.base64 ? `data:image/png;base64,${img.base64}` : undefined,
        status: img.status,
        projectName: undefined, // Canvas doesn't have projects
        workflowType: null,
        commercialScore: null,
        isEnhanced: img.source === 'canvas-node', // Node-based generations are enhancements
        canUpgrade: false
      });
    });

    return allActivities.slice(0, 8);
  }, [batch, recentGenerated, activeProject]);

  // Smart CTA based on user state (project-specific only)
  const primaryAction = useMemo(() => {
    if (batch.length === 0) {
      return {
        label: 'Upload Images',
        subtitle: 'Start analyzing your photos',
        mode: 'workspace' as const,
        icon: <PhotoIcon className="w-5 h-5" />
      };
    }
    if (projectStats.pending > 0) {
      return {
        label: `Analyze ${projectStats.pending} Image${projectStats.pending > 1 ? 's' : ''}`,
        subtitle: 'Continue your workflow',
        mode: 'workspace' as const,
        icon: <PhotoIcon className="w-5 h-5" />
      };
    }
    return {
      label: 'Upload More',
      subtitle: 'Add images to analyze',
      mode: 'workspace' as const,
      icon: <PhotoIcon className="w-5 h-5" />
    };
  }, [batch.length, projectStats.pending]);

  const successRate = projectStats.total > 0 ? Math.round((projectStats.processed / projectStats.total) * 100) : 0;

  // Empty state check (project-specific only)
  const isEmpty = batch.length === 0;
  const processedBadgeClass = isDark ? 'bg-emerald-500/10 text-emerald-300' : 'bg-emerald-100 text-emerald-700';
  const processingBadgeClass = isDark ? 'bg-indigo-500/10 text-indigo-200' : 'bg-indigo-100 text-indigo-700';
  const generatedBadgeClass = isDark ? 'bg-purple-500/10 text-purple-200' : 'bg-purple-100 text-purple-700';
  const heroContainerClass = isDark
    ? 'border-white/10 bg-gradient-to-br from-[#0f172a] via-[#1b1f3b] to-[#0f172a]'
    : 'border-slate-200 bg-gradient-to-br from-white via-slate-50 to-white';
  const heroGlowGradient = isDark
    ? 'from-indigo-500/20 via-purple-500/15 to-transparent'
    : 'from-indigo-200/60 via-purple-200/40 to-transparent';
  const metricPanelClass = isDark ? 'bg-slate-900/70 border-white/10' : 'bg-slate-50 border-slate-200';
  const cardSurfaceClass = isDark
    ? 'bg-slate-900/60 border border-white/10 shadow-[0_20px_45px_rgba(15,23,42,0.55)]'
    : 'bg-white/95 border border-slate-200 shadow-[0_20px_45px_rgba(15,23,42,0.12)]';
  const gradientBrand = isDark ? 'from-indigo-500 via-purple-500 to-pink-500' : 'from-indigo-600 via-purple-500 to-pink-500';
  const primaryButtonClass = `inline-flex items-center gap-2 px-6 py-3 rounded-2xl font-semibold text-white shadow-[0_18px_32px_rgba(79,70,229,0.35)] bg-gradient-to-r ${gradientBrand} hover:-translate-y-0.5 transition`;
  const secondaryButtonClass = isDark
    ? 'inline-flex items-center gap-2 px-6 py-3 rounded-2xl font-semibold border border-white/20 text-white hover:bg-white/10 transition'
    : 'inline-flex items-center gap-2 px-6 py-3 rounded-2xl font-semibold border border-slate-300 text-slate-700 hover:bg-slate-50 transition';
  const canvasPillButton = isDark
    ? 'text-indigo-200 border border-white/20 hover:bg-white/5'
    : 'text-indigo-600 border border-slate-200 hover:bg-slate-100';

  return (
    <div className="space-y-8">
      {/* Project hero */}
      <section
        className={`relative overflow-hidden rounded-[32px] border ${heroContainerClass}`}
      >
        <div className={`absolute inset-0 bg-gradient-to-br ${heroGlowGradient} pointer-events-none`} />
        <div className="relative z-10 px-6 py-8 md:px-10 md:py-10 flex flex-col gap-8">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex-1 space-y-5">
              <div className="flex flex-wrap items-center gap-3">
              <ProjectSelector
                projects={projects}
                activeProjectId={activeProjectId}
                isDark={isDark}
                onCreateProject={onCreateProject}
                onSwitchProject={onSwitchProject}
                onRenameProject={onRenameProject}
                onDeleteProject={onDeleteProject}
              />
              {activeProject && (
                  <span className={`text-xs uppercase tracking-[0.3em] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                  Created {new Date(activeProject.createdAt).toLocaleDateString()}
                  </span>
              )}
            </div>
            <div>
                <p className={`text-xs uppercase tracking-[0.4em] mb-3 ${isDark ? 'text-indigo-300' : 'text-indigo-600'}`}>Project pulse</p>
                <h1
                  className={`text-2xl md:text-3xl font-display ${
                    isDark ? 'text-white' : 'text-slate-900'
                  }`}
                >
                  {activeProject?.name || 'Stokkie Studio Dashboard'}
                </h1>
                <p className={`${isDark ? 'text-slate-300' : 'text-slate-600'} text-sm md:text-base`}>
                  Track analysis, enhancements, and canvas work-in-progress across your current batch.
              </p>
            </div>
              <div className="flex flex-wrap gap-3">
                {stats.processed > 0 && (
                  <span className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold ${processedBadgeClass}`}>
                    <span className="h-2 w-2 rounded-full bg-emerald-400" />
                    {stats.processed} processed
                  </span>
                )}
                {stats.processing > 0 && (
                  <span className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold ${processingBadgeClass}`}>
                    <span className="h-2 w-2 rounded-full bg-indigo-400 animate-pulse" />
                    {stats.processing} in progress
                  </span>
                )}
                {canvasStats.generated > 0 && (
                  <span className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold ${generatedBadgeClass}`}>
                    <span className="h-2 w-2 rounded-full bg-purple-400" />
                    {canvasStats.generated} generated
                  </span>
                )}
              </div>
            </div>
            <div className="w-full max-w-sm">
              <div
                className={`rounded-2xl border px-5 py-6 ${metricPanelClass}`}
              >
                <div className="flex items-center justify-between">
                  <span className={`text-xs uppercase tracking-[0.3em] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Success rate</span>
                  <span className={`text-2xl font-display ${isDark ? 'text-white' : 'text-slate-900'}`}>
                    {successRate}%
                  </span>
                </div>
                <p className={`text-xs mt-1 ${isDark ? 'text-slate-500' : 'text-slate-500'}`}>
                  {stats.errors > 0 ? `${stats.errors} errors detected` : 'All systems nominal'}
                </p>
                <div className="mt-5 grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <p className={isDark ? 'text-slate-400' : 'text-slate-500'}>Total images</p>
                    <p className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                      {stats.total}
                    </p>
                  </div>
                  <div>
                    <p className={isDark ? 'text-slate-400' : 'text-slate-500'}>Pending</p>
                    <p className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                      {stats.pending}
                    </p>
            </div>
          </div>
          <button
            onClick={() => onNavigate && onNavigate(primaryAction.mode)}
            className={`mt-6 w-full inline-flex items-center justify-between gap-6 rounded-2xl px-5 py-4 text-white bg-gradient-to-r ${gradientBrand} shadow-[0_20px_40px_rgba(79,70,229,0.45)] hover:-translate-y-0.5 transition`}
          >
            <div className="flex items-center gap-4">
              <span className="inline-flex h-11 w-11 rounded-2xl bg-white/15 items-center justify-center text-white">
                {primaryAction.icon}
              </span>
              <div className="text-left">
                <p className="text-base font-semibold" style={{ fontFamily: 'var(--font-display)' }}>
                  {primaryAction.label}
                </p>
                <p className="text-xs text-white/80">{primaryAction.subtitle}</p>
              </div>
            </div>
            <svg className="w-5 h-5 opacity-80" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Empty State - Show when project has no images */}
      {isEmpty && (
        <div className={`rounded-2xl p-12 text-center border transition-all duration-150 ${isDark ? 'bg-slate-800/30 border-slate-700' : 'bg-slate-50 border-slate-200'}`}>
          <div className={`w-16 h-16 mx-auto mb-6 rounded-2xl flex items-center justify-center ${isDark ? 'bg-indigo-500/10' : 'bg-indigo-100'}`}>
            <PhotoIcon className={`w-8 h-8 ${isDark ? 'text-indigo-400' : 'text-indigo-600'}`} />
          </div>
          <h3 className={`text-xl font-bold mb-2 ${isDark ? 'text-white' : 'text-slate-900'}`}>
            {activeProject?.name || 'Your Project'} is Empty
          </h3>
          <p className={`text-sm mb-6 max-w-md mx-auto ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
            Upload images to analyze with AI-powered feedback and metadata generation, or start creating in the Canvas mode
          </p>
          <div className="flex items-center justify-center gap-3 flex-wrap">
            <button
              onClick={() => onNavigate && onNavigate('workspace')}
              className={primaryButtonClass}
            >
              <UploadIcon className="w-5 h-5" />
              Upload Images
            </button>
            <button
              onClick={() => onNavigate && onNavigate('canvas')}
              className={secondaryButtonClass}
            >
              <SparklesIcon className="w-5 h-5" />
              Open Canvas
            </button>
          </div>
        </div>
      )}

      {/* Key metrics */}
      {!isEmpty && (
      <section className="space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <h3 className={`text-sm font-semibold uppercase tracking-[0.4em] ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
            Project metrics
          </h3>
          <span className={`text-xs ${isDark ? 'text-slate-500' : 'text-slate-500'}`}>
            Tracking {stats.total} images in this batch
          </span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {/* Row 1: Image Analysis Stats */}
          <StatCard
            label="Total Images"
            value={stats.total}
            subtitle={stats.pending > 0 ? `${stats.pending} pending analysis` : `${stats.processed} analyzed`}
            icon={<PhotoIcon className="w-5 h-5" />}
            color="default"
            progress={stats.total > 0 ? (stats.processed / stats.total) * 100 : 0}
            onClick={() => onNavigate && onNavigate('workspace')}
          />
        <StatCard
          label="Full Analysis"
          value={stats.fullAnalysis}
          subtitle={`${stats.total > 0 ? Math.round((stats.fullAnalysis / stats.total) * 100) : 0}% of total`}
          icon={
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="9"/>
              <path d="M12 7v5l3 3"/>
            </svg>
          }
          color="indigo"
          onClick={() => stats.fullAnalysis > 0 && onNavigate && onNavigate('workspace')}
        />
        <StatCard
          label="Quick Metadata"
          value={stats.quickMetadata}
          subtitle={stats.needsUpgrade > 0 ? `${stats.needsUpgrade} can upgrade` : 'Metadata only'}
          icon={
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="3" y="3" width="7" height="7"/>
              <line x1="14" y1="5" x2="21" y2="5"/>
              <line x1="14" y1="9" x2="21" y2="9"/>
            </svg>
          }
          color="sky"
          onClick={() => stats.quickMetadata > 0 && onNavigate && onNavigate('workspace')}
        />

        {/* Row 2: Enhancement & Quality Stats */}
        <StatCard
          label="Enhanced"
          value={stats.enhanced}
          subtitle={stats.enhanced > 0 ? 'AI-enhanced images' : 'No enhancements yet'}
          icon={<SparklesPhotoIcon className="w-5 h-5" />}
          color="purple"
          onClick={() => stats.enhanced > 0 && onNavigate && onNavigate('workspace')}
        />
        <StatCard
          label="Avg Score"
          value={stats.avgCommercialScore ? `${stats.avgCommercialScore}★` : 'N/A'}
          subtitle={stats.avgCommercialScore ? 'Commercial quality' : 'No scores yet'}
          icon={
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z"/>
            </svg>
          }
          color={
            stats.avgCommercialScore
              ? parseFloat(stats.avgCommercialScore) >= 4 ? 'emerald'
              : parseFloat(stats.avgCommercialScore) >= 3 ? 'indigo'
              : 'amber'
              : 'default'
          }
        />
        <StatCard
          label="Success Rate"
          value={`${successRate}%`}
          subtitle={stats.errors > 0 ? `${stats.errors} errors` : stats.processing > 0 ? `${stats.processing} in progress` : 'All complete'}
          icon={successRate >= 90 ? <CheckIcon className="w-5 h-5" /> : <WarningIcon className="w-5 h-5" />}
          color={successRate >= 90 ? 'emerald' : stats.errors > 0 ? 'red' : 'default'}
        />
        </div>
      </section>
      )}

      {/* Unified Card Grid - Shows Project and/or Canvas cards */}
      {((stats.fullAnalysis > 0 || stats.quickMetadata > 0) || (canvasNodes.length > 0 || canvasStats.generated > 0)) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Workflow Analysis Card - Compact (Project-specific) */}
          {!isEmpty && (stats.fullAnalysis > 0 || stats.quickMetadata > 0) && (
            <Card className={cardSurfaceClass}>
              <SectionHeader
                title="Workflow Analysis"
                icon={
                  <svg className="w-5 h-5 text-indigo-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="12" cy="12" r="9"/>
                    <path d="M12 7v5l3 3"/>
                  </svg>
                }
                right={
                  stats.needsUpgrade > 0 ? (
                    <div className={`px-2 py-1 rounded text-xs font-medium ${
                      isDark ? 'bg-amber-500/20 text-amber-300' : 'bg-amber-100 text-amber-700'
                    }`}>
                      {stats.needsUpgrade} can upgrade
                    </div>
                  ) : null
                }
              />
              <div className="space-y-3 mt-4">
                {/* Full Analysis Bar */}
                <div>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <div className="flex items-center gap-1.5">
                      <div className="w-2 h-2 rounded bg-indigo-500"></div>
                      <span className={isDark ? 'text-slate-300' : 'text-slate-700'}>Full Analysis</span>
                    </div>
                    <span className={`font-semibold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                      {stats.fullAnalysis} ({stats.total > 0 ? Math.round((stats.fullAnalysis / stats.total) * 100) : 0}%)
                    </span>
                  </div>
                  <div className={`h-1.5 rounded-full overflow-hidden ${isDark ? 'bg-slate-700' : 'bg-slate-200'}`}>
                    <div
                      className="h-full bg-indigo-500 transition-all duration-500"
                      style={{ width: `${stats.total > 0 ? (stats.fullAnalysis / stats.total) * 100 : 0}%` }}
                    ></div>
                  </div>
                </div>

                {/* Quick Metadata Bar */}
                <div>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <div className="flex items-center gap-1.5">
                      <div className="w-2 h-2 rounded bg-sky-500"></div>
                      <span className={isDark ? 'text-slate-300' : 'text-slate-700'}>Quick Metadata</span>
                    </div>
                    <span className={`font-semibold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                      {stats.quickMetadata} ({stats.total > 0 ? Math.round((stats.quickMetadata / stats.total) * 100) : 0}%)
                    </span>
                  </div>
                  <div className={`h-1.5 rounded-full overflow-hidden ${isDark ? 'bg-slate-700' : 'bg-slate-200'}`}>
                    <div
                      className="h-1.5 bg-sky-500 transition-all duration-500"
                      style={{ width: `${stats.total > 0 ? (stats.quickMetadata / stats.total) * 100 : 0}%` }}
                    ></div>
                  </div>
                </div>

                {/* Pending Bar */}
                {stats.pending > 0 && (
                  <div>
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <div className="flex items-center gap-1.5">
                        <div className="w-2 h-2 rounded bg-slate-400"></div>
                        <span className={isDark ? 'text-slate-300' : 'text-slate-700'}>Pending</span>
                      </div>
                      <span className={`font-semibold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                        {stats.pending} ({stats.total > 0 ? Math.round((stats.pending / stats.total) * 100) : 0}%)
                      </span>
                    </div>
                    <div className={`h-1.5 rounded-full overflow-hidden ${isDark ? 'bg-slate-700' : 'bg-slate-200'}`}>
                      <div
                        className="h-full bg-slate-400 transition-all duration-500"
                        style={{ width: `${stats.total > 0 ? (stats.pending / stats.total) * 100 : 0}%` }}
                      ></div>
                    </div>
                  </div>
                )}
              </div>
            </Card>
          )}

          {/* Canvas Activity Card - Compact (Independent of project) */}
          {(canvasNodes.length > 0 || canvasStats.generated > 0) && (
            <Card className={cardSurfaceClass}>
              <SectionHeader
                title="Canvas Activity"
                icon={<SparklesIcon className="w-5 h-5 text-purple-400" />}
                right={
                  <button
                    onClick={() => onNavigate && onNavigate('canvas')}
                    className={`text-xs font-medium px-2 py-1 rounded transition-colors ${
                      isDark
                        ? 'text-indigo-400 hover:text-indigo-300 hover:bg-indigo-500/10'
                        : 'text-indigo-600 hover:text-indigo-700 hover:bg-indigo-50'
                    }`}
                  >
                    Open Canvas
                  </button>
                }
              />
              <div className="grid grid-cols-2 gap-3 mt-4">
                <div className="text-center">
                  <div className={`text-2xl font-bold ${isDark ? 'text-indigo-400' : 'text-indigo-600'}`}>
                    {canvasNodes.length}
                  </div>
                  <div className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>Nodes</div>
                </div>
                <div className="text-center">
                  <div className={`text-2xl font-bold ${isDark ? 'text-purple-400' : 'text-purple-600'}`}>
                    {canvasStats.generated}
                  </div>
                  <div className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>Generated</div>
                </div>
              </div>
            </Card>
          )}
        </div>
      )}

      {/* Navigation Cards - Quick Access */}
      <section className="space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <h3 className={`text-sm font-semibold uppercase tracking-[0.4em] ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
            Quick access
          </h3>
          <span className={`text-xs ${isDark ? 'text-slate-500' : 'text-slate-500'}`}>
            Jump back into the tools you use the most
          </span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <NavigationCard
          title="Creative Canvas"
          description="Generate, enhance, and compose with AI-powered visual tools"
          icon={
            <svg className="w-7 h-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/>
              <path d="M3 9h18"/>
              <path d="M9 21V9"/>
            </svg>
          }
          gradient="indigo-purple"
          stats={canvasNodes.length > 0 ? `${canvasNodes.length} node${canvasNodes.length > 1 ? 's' : ''} • ${canvasStats.generated} generated` : 'Start creating'}
          onClick={() => onNavigate && onNavigate('canvas')}
        />

        <NavigationCard
          title="Analyze Images"
          description="Full professional analysis with SEO metadata • Or quick metadata-only mode for faster workflow"
          icon={<UploadIcon className="w-7 h-7" />}
          gradient="purple-pink"
          stats={
            projectStats.pending > 0 ? `${projectStats.pending} pending` :
            projectStats.fullAnalysis > 0 || projectStats.quickMetadata > 0
              ? `${projectStats.fullAnalysis} full • ${projectStats.quickMetadata} quick`
              : batch.length > 0 ? `${batch.length} image${batch.length > 1 ? 's' : ''}` : 'Upload images'
          }
          badge={projectStats.pending}
          onClick={() => onNavigate && onNavigate('workspace')}
        />

        <NavigationCard
          title="AI Assistant"
          description="Get expert help and learn stock photography best practices"
          icon={<QuestionMarkCircleIcon className="w-7 h-7" />}
          gradient="emerald-teal"
          stats="Ask anything"
          onClick={() => onNavigate && onNavigate('qa')}
        />
        </div>
      </section>

      {/* Unified Activity Timeline - Show if there's activity from project OR canvas */}
      {activityItems.length > 0 && (
        <div className="transition-all duration-150">
          <Card padding="lg" className={cardSurfaceClass}>
            <SectionHeader
              title="Recent Activity"
              icon={<TrendingUpIcon className="w-5 h-5 text-cyan-400" />}
              right={
                <span className={`text-sm ${isDark ? 'text-slate-500' : 'text-slate-500'}`}>
                  Last {activityItems.length} items
                </span>
              }
            />
            <ActivityTimeline items={activityItems} maxItems={8} />
          </Card>
        </div>
      )}

    </div>
  );
};