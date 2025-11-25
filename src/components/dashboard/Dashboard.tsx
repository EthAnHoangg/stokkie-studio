import React, { useMemo, useState, useEffect, useRef } from 'react';
import { kvGet, getManyImagesFromIDB } from '../../utils/idb';
import type { BatchImage, Project } from '../../types';
import { PhotoIcon, SparklesIcon, WarningIcon, CheckIcon, QuestionMarkCircleIcon, UploadIcon, SparklesPhotoIcon } from '../common/icons';
import { Card, SectionHeader } from '../common/ui/Card';
import { StatCard } from '../common/ui/StatCard';
import { ActivityTimeline } from './ActivityTimeline';
import { NavigationCard } from './NavigationCard';
import { ProjectSelector } from '../workspace/ProjectSelector';
import { useTheme } from '../../contexts/ThemeContext';

// TrendingUpIcon component
const TrendingUpIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <polyline points="23 6 13.5 15.5 8.5 10.5 1 18" />
    <polyline points="17 6 23 6 23 12" />
  </svg>
);

const formatTimeAgo = (date: Date | string | undefined) => {
  if (!date) return 'Recently';
  const d = new Date(date);
  const now = new Date();
  const diffInSeconds = Math.floor((now.getTime() - d.getTime()) / 1000);

  if (diffInSeconds < 60) return 'Just now';
  if (diffInSeconds < 3600) return `${Math.floor(diffInSeconds / 60)}m ago`;
  if (diffInSeconds < 86400) return `${Math.floor(diffInSeconds / 3600)}h ago`;
  return `${Math.floor(diffInSeconds / 86400)}d ago`;
};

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
  timestamp?: Date;
  nodeType?: string; // Preserve the actual node type for proper activity labeling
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
    // Sort gallery images by createdAt before mapping
    const sortedGalleryImages = [...galleryImages].sort((a: any, b: any) => {
      const aTime = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const bTime = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return bTime - aTime;
    });

    const fromCanvasGallery = sortedGalleryImages.slice(0, 6).map((img: any) => ({
      id: img.id,
      base64: img.base64 || galleryImageMap[img.id],
      prompt: img.prompt,
      source: 'canvas' as const,
      status: 'complete' as const,
      timestamp: img.createdAt ? new Date(img.createdAt) : undefined,
    }));

    // Sort canvas nodes by createdAt before filtering
    const sortedCanvasNodes = [...canvasNodes]
      .filter(isCanvasGeneratedNode)
      .sort((a: any, b: any) => {
        const aTime = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const bTime = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return bTime - aTime;
      });

    const fromCanvasNodes = sortedCanvasNodes
      .slice(0, 6)
      .map((n: any) => ({
        id: n.id,
        base64: n.imageData || nodeImageMap[n.id],
        prompt: n.prompt, // Keep prompt as-is, don't add fallbacks here
        source: 'canvas-node' as const,
        status: n.status as RecentGeneratedItem['status'],
        timestamp: n.createdAt ? new Date(n.createdAt) : undefined,
        nodeType: n.type, // Preserve the actual node type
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

    // Sort the final merged list by timestamp descending (most recent first)
    return deduped.sort((a, b) => {
      const aTime = a.timestamp ? a.timestamp.getTime() : 0;
      const bTime = b.timestamp ? b.timestamp.getTime() : 0;
      return bTime - aTime;
    }).slice(0, 6);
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

    // Sort batch images by createdAt before processing
    const sortedBatch = [...batch].sort((a, b) => {
      const aTime = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const bTime = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return bTime - aTime;
    });

    // Add recent uploads/analyzed images from batch
    sortedBatch.slice(0, 8).forEach(img => {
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

      // Add main image activity (upload/analyze)
      allActivities.push({
        id: img.id,
        type: img.status === 'complete' && (img.feedback || img.metadata) ? 'analyze' : 'upload' as const,
        title: img.file.file.name,
        timestamp: formatTimeAgo(img.createdAt),
        rawDate: img.createdAt ? new Date(img.createdAt) : new Date(0),
        thumbnail: img.file.base64 ? `data:${img.file.mimeType || 'image/png'};base64,${img.file.base64}` : img.file.previewUrl,
        status: img.status,
        projectName: activeProject?.name,
        workflowType,
        commercialScore,
        isEnhanced,
        canUpgrade,
        errorMessage: img.status === 'error' ? 'Analysis failed' : undefined
      });

      // Add separate activity entries for each enhancement
      if (img.history && img.history.length > 0) {
        img.history.forEach((enhancement, index) => {
          if (enhancement.createdAt) {
            allActivities.push({
              id: `${img.id}-enhancement-${index}`,
              type: 'enhance' as const,
              title: `Enhanced: ${img.file.file.name}`,
              timestamp: formatTimeAgo(enhancement.createdAt),
              rawDate: enhancement.createdAt ? new Date(enhancement.createdAt) : new Date(0),
              thumbnail: `data:${img.file.mimeType || 'image/png'};base64,${enhancement.base64}`,
              status: 'complete' as const,
              projectName: activeProject?.name,
              workflowType: null,
              commercialScore: null,
              isEnhanced: true,
              canUpgrade: false,
              errorMessage: undefined
            });
          }
        });
      }
    });

    // Add recent generations from canvas
    recentGenerated.slice(0, 4).forEach(img => {
      // Determine the correct activity type based on node type
      let activityType: 'upload' | 'generate' | 'enhance' | 'analyze';
      let isEnhancedFlag = false;
      let title = img.prompt || 'Canvas Image';

      if (img.source === 'canvas') {
        // Gallery images are always generations
        activityType = 'generate';
        title = img.prompt || 'AI Generated Image';
      } else {
        // Canvas nodes - check the actual node type
        if (img.nodeType === 'generate') {
          activityType = 'generate';
          title = img.prompt || 'AI Generated Image';
        } else if (img.nodeType === 'enhance') {
          activityType = 'enhance';
          isEnhancedFlag = true;
          title = img.prompt || 'AI Enhanced Image';
        } else if (img.nodeType === 'inpaint') {
          activityType = 'enhance';
          isEnhancedFlag = true;
          title = img.prompt || 'AI Inpainted Image';
        } else if (img.nodeType === 'image') {
          // Regular image nodes are uploads
          activityType = 'upload';
          title = img.prompt || 'Canvas Upload';
        } else if (img.nodeType === 'analysis') {
          activityType = 'analyze';
          title = img.prompt || 'Deep Analysis';
        } else {
          // Fallback for unknown types
          activityType = 'generate';
          title = img.prompt || 'Canvas Image';
        }
      }

      allActivities.push({
        id: img.id,
        type: activityType,
        title: title,
        timestamp: formatTimeAgo(img.timestamp),
        rawDate: img.timestamp ? new Date(img.timestamp) : new Date(0),
        thumbnail: img.base64 ? `data:image/png;base64,${img.base64}` : undefined,
        status: img.status,
        projectName: undefined, // Canvas doesn't have projects
        workflowType: null,
        commercialScore: null,
        isEnhanced: isEnhancedFlag,
        canUpgrade: false
      });
    });

    return allActivities.sort((a, b) => b.rawDate.getTime() - a.rawDate.getTime()).slice(0, 8);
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


  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pb-10">
      {/* Top Row: Hero & Primary Stats */}
      <div className={`lg:col-span-${isEmpty ? '12' : '8'} flex flex-col`}>
        <section className={`relative overflow-hidden rounded-[32px] border ${heroContainerClass} flex-1 flex flex-col`}>
          <div className={`absolute inset-0 bg-gradient-to-br ${heroGlowGradient} pointer-events-none`} />

          <div className="relative z-10 p-5 flex flex-col gap-3 h-full">
            {/* Header Area */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <ProjectSelector
                  projects={projects}
                  activeProjectId={activeProjectId}
                  isDark={isDark}
                  onCreateProject={onCreateProject}
                  onSwitchProject={onSwitchProject}
                  onRenameProject={onRenameProject}
                  onDeleteProject={onDeleteProject}
                />
                {activeProject && !isEmpty && (
                  <span className={`text-xs font-medium uppercase tracking-wider ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>
                    {new Date(activeProject.createdAt).toLocaleDateString()}
                  </span>
                )}
              </div>

              <div>
                <h1 className={`text-3xl md:text-4xl font-display font-bold mb-2 ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  {isEmpty ? (activeProject?.name || 'New Project') : (activeProject?.name || 'Dashboard')}
                </h1>
                <p className={`text-lg ${isDark ? 'text-slate-400' : 'text-slate-600'} max-w-xl`}>
                  {isEmpty
                    ? 'Start your creative journey by uploading images or generating new assets.'
                    : 'Track analysis, enhancements, and canvas work-in-progress.'}
                </p>
              </div>
            </div>

            {/* Badges / Status */}
            {!isEmpty && (
              <div className="flex flex-wrap gap-3 pt-2">
                {stats.processed > 0 && (
                  <span className={`inline-flex items-center gap-2 px-2.5 py-1 rounded-full text-xs font-semibold ${processedBadgeClass}`}>
                    <span className="h-2 w-2 rounded-full bg-emerald-400" />
                    {stats.processed} processed
                  </span>
                )}
                {stats.processing > 0 && (
                  <span className={`inline-flex items-center gap-2 px-2.5 py-1 rounded-full text-xs font-semibold ${processingBadgeClass}`}>
                    <span className="h-2 w-2 rounded-full bg-indigo-400 animate-pulse" />
                    {stats.processing} in progress
                  </span>
                )}
                {canvasStats.generated > 0 && (
                  <span className={`inline-flex items-center gap-2 px-2.5 py-1 rounded-full text-xs font-semibold ${generatedBadgeClass}`}>
                    <span className="h-2 w-2 rounded-full bg-purple-400" />
                    {canvasStats.generated} generated
                  </span>
                )}
              </div>
            )}

            {/* Empty State Actions */}
            {isEmpty && (
              <div className="flex flex-wrap gap-4 mt-6">
                <button onClick={() => onNavigate && onNavigate('workspace')} className={primaryButtonClass}>
                  <UploadIcon className="w-5 h-5" />
                  Upload Images
                </button>
                <button onClick={() => onNavigate && onNavigate('canvas')} className={secondaryButtonClass}>
                  <SparklesIcon className="w-5 h-5" />
                  Open Canvas
                </button>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Top Row: Success/Metrics Panel (Only if not empty) */}
      {!isEmpty && (
        <div className="lg:col-span-4">
          <div className={`h-full rounded-[32px] border p-5 flex flex-col justify-between relative overflow-hidden ${metricPanelClass}`}>
            {/* Background decorative elements */}
            <div className={`absolute top-0 right-0 w-32 h-32 bg-gradient-to-br ${isDark ? 'from-indigo-500/10' : 'from-indigo-500/5'} to-transparent rounded-bl-[100px] pointer-events-none`} />

            <div>
              <div className="flex items-center justify-between mb-2">
                <span className={`text-xs font-bold uppercase tracking-widest ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Success Rate</span>
                <div className={`p-2 rounded-full ${successRate >= 90 ? 'bg-emerald-500/10 text-emerald-500' : 'bg-amber-500/10 text-amber-500'}`}>
                  {successRate >= 90 ? <CheckIcon className="w-4 h-4" /> : <WarningIcon className="w-4 h-4" />}
                </div>
              </div>
              <div className={`text-5xl font-display font-bold mb-2 ${isDark ? 'text-white' : 'text-slate-900'}`}>
                {successRate}%
              </div>
              <p className={`text-sm ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                {stats.errors > 0 ? `${stats.errors} issues requiring attention` : 'All systems nominal'}
              </p>
            </div>

            <div className="space-y-4 mt-3">
              <div className="grid grid-cols-2 gap-3">
                <div className={`p-3 rounded-2xl ${isDark ? 'bg-slate-800/50' : 'bg-slate-100/50'}`}>
                  <div className={`text-xs uppercase tracking-wider mb-1 ${isDark ? 'text-slate-500' : 'text-slate-500'}`}>Total</div>
                  <div className={`text-2xl font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>{stats.total}</div>
                </div>
                <div className={`p-3 rounded-2xl ${isDark ? 'bg-slate-800/50' : 'bg-slate-100/50'}`}>
                  <div className={`text-xs uppercase tracking-wider mb-1 ${isDark ? 'text-slate-500' : 'text-slate-500'}`}>Pending</div>
                  <div className={`text-2xl font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>{stats.pending}</div>
                </div>
              </div>

              <button
                onClick={() => onNavigate && onNavigate(primaryAction.mode)}
                className={`w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl font-semibold text-white shadow-lg shadow-indigo-500/25 transition-transform hover:-translate-y-0.5 bg-gradient-to-r ${gradientBrand}`}
              >
                {primaryAction.icon}
                <span>{primaryAction.label}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bottom Row: Detailed Stats & Activity */}
      {!isEmpty && (
        <>
          <div className="lg:col-span-8 space-y-6">
            <div className="flex items-center justify-between mb-3 px-2">
              <h3 className={`text-sm font-bold uppercase tracking-widest ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>Detailed Metrics</h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <StatCard
                label="Full Analysis"
                value={stats.fullAnalysis}
                subtitle="Deep metadata & editorial"
                icon={<CheckIcon className="w-5 h-5" />}
                color="indigo"
                onClick={() => stats.fullAnalysis > 0 && onNavigate && onNavigate('workspace')}
              />
              <StatCard
                label="Quick Metadata"
                value={stats.quickMetadata}
                subtitle={stats.needsUpgrade > 0 ? `${stats.needsUpgrade} can upgrade` : 'Basic tagging'}
                icon={<SparklesPhotoIcon className="w-5 h-5" />}
                color="sky"
                onClick={() => stats.quickMetadata > 0 && onNavigate && onNavigate('workspace')}
              />
              <StatCard
                label="Enhanced"
                value={stats.enhanced}
                subtitle="AI-improved assets"
                icon={<SparklesIcon className="w-5 h-5" />}
                color="purple"
                onClick={() => stats.enhanced > 0 && onNavigate && onNavigate('workspace')}
              />
              <StatCard
                label="Avg Score"
                value={stats.avgCommercialScore ? `${stats.avgCommercialScore}★` : 'N/A'}
                subtitle="Commercial Potential"
                icon={<TrendingUpIcon className="w-5 h-5" />}
                color={
                  stats.avgCommercialScore
                    ? parseFloat(stats.avgCommercialScore) >= 4 ? 'emerald'
                      : parseFloat(stats.avgCommercialScore) >= 3 ? 'indigo'
                        : 'amber'
                    : 'default'
                }
              />
            </div>



            {/* Canvas Activity Card - Restored */}
            {(canvasNodes.length > 0 || canvasStats.generated > 0) && (
              <div className={`relative overflow-hidden rounded-[24px] border transition-all duration-300 ${isDark ? 'bg-slate-900/60 border-white/10' : 'bg-white/80 border-slate-200'}`}>


                <div className="relative z-10 p-5">
                  <SectionHeader
                    title="Canvas Activity"
                    icon={<SparklesIcon className="w-5 h-5 text-purple-400" />}
                    right={
                      <button
                        onClick={() => onNavigate && onNavigate('canvas')}
                        className={`text-xs font-bold px-3 py-1.5 rounded-full transition-colors ${isDark
                          ? 'text-indigo-300 bg-indigo-500/10 hover:bg-indigo-500/20'
                          : 'text-indigo-600 bg-indigo-50 hover:bg-indigo-100'
                          }`}
                      >
                        Open Canvas
                      </button>
                    }
                  />
                  <div className="grid grid-cols-2 gap-3 mt-4">
                    <div className={`p-3 rounded-2xl ${isDark ? 'bg-slate-800/50' : 'bg-slate-100/50'}`}>
                      <div className={`text-xs font-bold uppercase tracking-widest mb-1 ${isDark ? 'text-slate-500' : 'text-slate-500'}`}>Nodes</div>
                      <div className={`text-2xl font-display font-bold ${isDark ? 'text-indigo-400' : 'text-indigo-600'}`}>
                        {canvasNodes.length}
                      </div>
                    </div>
                    <div className={`p-3 rounded-2xl ${isDark ? 'bg-slate-800/50' : 'bg-slate-100/50'}`}>
                      <div className={`text-xs font-bold uppercase tracking-widest mb-1 ${isDark ? 'text-slate-500' : 'text-slate-500'}`}>Generated</div>
                      <div className={`text-2xl font-display font-bold ${isDark ? 'text-purple-400' : 'text-purple-600'}`}>
                        {canvasStats.generated}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="lg:col-span-4">
            <div className="flex items-center justify-between mb-3 px-2">
              <h3 className={`text-sm font-bold uppercase tracking-widest ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>Activity</h3>
            </div>
            <div className={`rounded-[32px] p-5 h-fit ${cardSurfaceClass}`}>
              <ActivityTimeline items={activityItems} maxItems={6} />
            </div>
          </div>
        </>
      )}

      {/* Quick Access Navigation - Moved to bottom */}
      <div className="lg:col-span-12">
        <div className="flex items-center justify-between mb-3 px-2">
          <h3 className={`text-sm font-bold uppercase tracking-widest ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>Quick Access</h3>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <NavigationCard
            title="Creative Canvas"
            description="Generate, enhance, and compose with AI-powered visual tools"
            icon={<SparklesIcon className="w-6 h-6" />}
            gradient="indigo-purple"
            stats={canvasNodes.length > 0 ? `${canvasNodes.length} nodes • ${canvasStats.generated} generated` : 'Start creating'}
            onClick={() => onNavigate && onNavigate('canvas')}
          />
          <NavigationCard
            title="Analyze Images"
            description="Full professional analysis with SEO metadata & tagging"
            icon={<UploadIcon className="w-6 h-6" />}
            gradient="purple-pink"
            stats={projectStats.pending > 0 ? `${projectStats.pending} pending` : 'Upload & Analyze'}
            badge={projectStats.pending}
            onClick={() => onNavigate && onNavigate('workspace')}
          />
          <NavigationCard
            title="AI Assistant"
            description="Get expert help and learn stock photography best practices"
            icon={<QuestionMarkCircleIcon className="w-6 h-6" />}
            gradient="emerald-teal"
            stats="Ask anything"
            onClick={() => onNavigate && onNavigate('qa')}
          />
        </div>
      </div>
    </div>
  );
};