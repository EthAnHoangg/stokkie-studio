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
  
  // Read canvas data from localStorage
  const [canvasNodes, setCanvasNodes] = useState<any[]>([]);
  const [galleryImages, setGalleryImages] = useState<any[]>([]);
  const [nodeImageMap, setNodeImageMap] = useState<Record<string, string>>({});
  const [galleryImageMap, setGalleryImageMap] = useState<Record<string, string>>({});
  
  // Track previous values to avoid unnecessary updates
  const prevNodesRef = useRef<string>('');
  const prevGalleryRef = useRef<string>('');
  const prevNodeImageMapRef = useRef<string>('');
  const prevGalleryImageMapRef = useRef<string>('');

  // Helper to compare arrays/objects by JSON stringify (for simple comparison)
  const arraysEqual = (a: any[], b: any[]): boolean => {
    if (a.length !== b.length) return false;
    return JSON.stringify(a) === JSON.stringify(b);
  };

  const objectsEqual = (a: Record<string, string>, b: Record<string, string>): boolean => {
    const keysA = Object.keys(a).sort();
    const keysB = Object.keys(b).sort();
    if (keysA.length !== keysB.length) return false;
    return keysA.every(key => a[key] === b[key]);
  };

  // Optimized canvas data loading with visibility check and state comparison
  useEffect(() => {
    let cancelled = false;
    let intervalId: NodeJS.Timeout | null = null;
    let retryCount = 0;
    const MAX_RETRIES = 3;

    const loadCanvasData = async () => {
      // Skip if document is hidden (tab not visible)
      if (document.hidden) {
        return;
      }

      try {
        const [nodes, gallery] = await Promise.all([
          kvGet<any[]>('canvas-nodes'),
          kvGet<any[]>('canvas-gallery')
        ]);
        
        if (cancelled) return;

        // Only update state if data has actually changed
        const nodesStr = JSON.stringify(nodes || []);
        const galleryStr = JSON.stringify(gallery || []);
        
        if (nodesStr !== prevNodesRef.current) {
          prevNodesRef.current = nodesStr;
          setCanvasNodes(prev => {
            // Use functional update and compare
            if (arraysEqual(prev, nodes || [])) return prev;
            return nodes || [];
          });
        }
        
        if (galleryStr !== prevGalleryRef.current) {
          prevGalleryRef.current = galleryStr;
          setGalleryImages(prev => {
            if (arraysEqual(prev, gallery || [])) return prev;
            return gallery || [];
          });
        }

        // Hydrate images from IDB image store for both nodes and gallery
        const nodeIds = (nodes || [])
          .filter(isCanvasNodeWithImage)
          .map((n: any) => n.id);
        const galleryIds = (gallery || []).map((g: any) => g.id);

        if (nodeIds.length === 0 && galleryIds.length === 0) {
          // No images to load, but still check if maps need clearing
          setNodeImageMap(prev => {
            if (Object.keys(prev).length > 0) {
              prevNodeImageMapRef.current = '';
              return {};
            }
            return prev;
          });
          setGalleryImageMap(prev => {
            if (Object.keys(prev).length > 0) {
              prevGalleryImageMapRef.current = '';
              return {};
            }
            return prev;
          });
          return;
        }

        const [nodeRecMap, galleryRecMap] = await Promise.all([
          getManyImagesFromIDB(nodeIds),
          getManyImagesFromIDB(galleryIds)
        ]);
        
        if (cancelled) return;

        const nodeMap: Record<string, string> = {};
        Object.keys(nodeRecMap).forEach(id => {
          const rec = nodeRecMap[id];
          if (rec?.base64) nodeMap[id] = rec.base64;
        });
        
        const galMap: Record<string, string> = {};
        Object.keys(galleryRecMap).forEach(id => {
          const rec = galleryRecMap[id];
          if (rec?.base64) galMap[id] = rec.base64;
        });

        // Only update if maps have changed
        const nodeMapStr = JSON.stringify(nodeMap);
        const galMapStr = JSON.stringify(galMap);
        
        if (nodeMapStr !== prevNodeImageMapRef.current) {
          prevNodeImageMapRef.current = nodeMapStr;
          setNodeImageMap(prev => {
            if (objectsEqual(prev, nodeMap)) return prev;
            return nodeMap;
          });
        }
        
        if (galMapStr !== prevGalleryImageMapRef.current) {
          prevGalleryImageMapRef.current = galMapStr;
          setGalleryImageMap(prev => {
            if (objectsEqual(prev, galMap)) return prev;
            return galMap;
          });
        }

        retryCount = 0; // Reset retry count on success
      } catch (err) {
        console.error('Failed to load canvas data:', err);
        retryCount++;
        if (retryCount >= MAX_RETRIES) {
          console.warn('Max retries reached for canvas data loading');
        }
      }
    };

    // Initial load
    loadCanvasData();

    // Use longer polling interval (5 seconds instead of 2) and only when visible
    const handleVisibilityChange = () => {
      if (!document.hidden) {
        // Reload immediately when tab becomes visible
        loadCanvasData();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    
    // Poll every 5 seconds (reduced from 2 seconds)
    intervalId = setInterval(loadCanvasData, 5000);

    return () => {
      cancelled = true;
      if (intervalId) clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []); // Only run once on mount - polling handles updates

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

  // Canvas-specific stats (global, not project-scoped)
  const canvasStats = useMemo(() => {
    const canvasImages = canvasNodes.filter(isCanvasImageNode).length;
    const canvasProcessing = canvasNodes.filter(n => n.status === 'processing').length;
    const canvasErrors = canvasNodes.filter(n => n.status === 'error').length;
    const canvasGallery = galleryImages.length;

    return {
      images: canvasImages,
      processing: canvasProcessing,
      errors: canvasErrors,
      generated: canvasGallery
    };
  }, [canvasNodes, galleryImages]);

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
  // Recent generated: canvas gallery and nodes (global, not project-specific)
  const recentGenerated = useMemo(() => {
    // Items saved by canvas gallery (explicit saves)
    const fromCanvasGallery = galleryImages.slice(0, 6).map((img: any) => ({
      id: img.id,
      base64: img.base64 || galleryImageMap[img.id],
      prompt: img.prompt,
      source: 'canvas' as const,
      status: 'complete' as const
    }));

    // Live canvas nodes (includes processing and completed that may not be in gallery yet)
    const fromCanvasNodes = canvasNodes
      .filter(isCanvasGeneratedNode)
      .slice(0, 6)
      .map((n: any) => ({
        id: n.id,
        base64: n.imageData || nodeImageMap[n.id],
        prompt: n.prompt || (n.type === 'enhance' ? 'Enhancement' : n.type === 'inpaint' ? 'Inpaint' : 'Canvas Image'),
        source: 'canvas-node' as const,
        status: n.status as 'processing' | 'complete' | 'error' | 'idle'
      }));

    // Merge with preference and de-duplicate by content (prefer Canvas gallery entry that shows the tag)
    // Preference order: canvas gallery → canvas nodes
    const mergedInPreference = [...fromCanvasGallery, ...fromCanvasNodes];
    const seen = new Set<string>();
    const deduped: typeof mergedInPreference = [];
    for (const item of mergedInPreference) {
      // Use base64 as the primary identity for duplicates; fall back to id if missing
      // If both have base64, compare by base64; if one has base64 and other doesn't, treat as different
      const key = item.base64 ? `base64:${item.base64}` : `id:${item.id}`;
      if (key && !seen.has(key)) {
        seen.add(key);
        deduped.push(item);
      }
    }
    return deduped.slice(0, 6);
  }, [galleryImages, canvasNodes, nodeImageMap, galleryImageMap]);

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
        label: 'Start Creating',
        subtitle: 'Begin your creative journey',
        mode: 'canvas' as const,
        icon: <SparklesIcon className="w-5 h-5" />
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
      label: 'Create New',
      subtitle: 'Start a new project',
      mode: 'canvas' as const,
      icon: <SparklesIcon className="w-5 h-5" />
    };
  }, [batch.length, projectStats.pending]);

  const successRate = projectStats.total > 0 ? Math.round((projectStats.processed / projectStats.total) * 100) : 0;

  // Empty state check (project-specific only)
  const isEmpty = batch.length === 0;

  return (
    <div className="space-y-5">
      {/* Hero Section - Project-Focused with Smart CTA */}
      <div className={`rounded-2xl p-6 backdrop-blur-sm border-2 transition-all duration-150 ${isDark ? 'bg-slate-800/60 border-slate-700' : 'bg-white border-slate-200'}`}>
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
          <div className="flex-1 w-full lg:w-auto space-y-4">
            {/* Project Selector */}
            <div className="flex items-center gap-4 flex-wrap">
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
                <div className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                  Created {new Date(activeProject.createdAt).toLocaleDateString()}
                </div>
              )}
            </div>

            {/* Welcome Message */}
            <div>
              <h2 className={`text-xl font-bold mb-1 ${isDark ? 'text-white' : 'text-slate-900'}`}>
                Welcome back to Stokkie
              </h2>
              <p className={`text-sm ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                AI-powered tools for professional stock photography
              </p>
            </div>

            {/* Inline Quick Stats */}
            <div className="flex items-center gap-4 text-sm flex-wrap">
              {stats.processed > 0 && (
                <div className="flex items-center gap-1.5">
                  <div className="w-2 h-2 rounded-full bg-emerald-400"></div>
                  <span className={isDark ? 'text-slate-300' : 'text-slate-700'}>
                    {stats.processed} Processed
                  </span>
                </div>
              )}
              {stats.processing > 0 && (
                <div className="flex items-center gap-1.5">
                  <div className="w-2 h-2 rounded-full bg-indigo-400 animate-pulse"></div>
                  <span className={isDark ? 'text-slate-300' : 'text-slate-700'}>
                    {stats.processing} In Progress
                  </span>
                </div>
              )}
              {canvasStats.generated > 0 && (
                <div className="flex items-center gap-1.5">
                  <div className="w-2 h-2 rounded-full bg-purple-400"></div>
                  <span className={isDark ? 'text-slate-300' : 'text-slate-700'}>
                    {canvasStats.generated} Generated
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Smart Primary CTA */}
          <button
            onClick={() => onNavigate && onNavigate(primaryAction.mode)}
            className={`flex items-center gap-3 px-6 py-3 rounded-xl font-semibold transition-all shadow-lg hover:shadow-xl group ${
              isDark
                ? 'bg-indigo-600 hover:bg-indigo-700 text-white'
                : 'bg-indigo-600 hover:bg-indigo-700 text-white'
            }`}
          >
            {primaryAction.icon}
            <div className="text-left">
              <div className="font-bold">{primaryAction.label}</div>
              <div className={`text-xs ${isDark ? 'text-indigo-200' : 'text-indigo-100'}`}>
                {primaryAction.subtitle}
              </div>
            </div>
            <svg className="w-4 h-4 group-hover:translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </button>
        </div>
      </div>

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
              className={`flex items-center gap-2 px-6 py-3 rounded-xl font-semibold transition-all shadow-md hover:shadow-lg ${
                isDark ? 'bg-indigo-600 hover:bg-indigo-700 text-white' : 'bg-indigo-600 hover:bg-indigo-700 text-white'
              }`}
            >
              <UploadIcon className="w-5 h-5" />
              Upload Images
            </button>
            <button
              onClick={() => onNavigate && onNavigate('canvas')}
              className={`flex items-center gap-2 px-6 py-3 rounded-xl font-semibold transition-all border ${
                isDark
                  ? 'border-slate-600 hover:bg-slate-700 text-slate-300'
                  : 'border-slate-300 hover:bg-slate-50 text-slate-700'
              }`}
            >
              <SparklesIcon className="w-5 h-5" />
              Open Canvas
            </button>
          </div>
        </div>
      )}

      {/* Key Metrics - Project-Focused Grid - Only show if there are images */}
      {!isEmpty && (
      <div>
        <div className="flex items-center gap-2 mb-3">
          <h3 className={`text-sm font-semibold uppercase tracking-wider ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
            Project Metrics
          </h3>
          <div className={`flex-1 h-px ${isDark ? 'bg-slate-700' : 'bg-slate-200'}`}></div>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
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
      </div>
      )}

      {/* Unified Card Grid - Project-First Layout */}
      {!isEmpty && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Workflow Analysis Card - Compact */}
          {(stats.fullAnalysis > 0 || stats.quickMetadata > 0) && (
            <Card>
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

          {/* Canvas Activity Card - Compact */}
          {(canvasNodes.length > 0 || canvasStats.generated > 0) && (
            <Card>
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
      <div>
        <div className="flex items-center gap-2 mb-3">
          <h3 className={`text-sm font-semibold uppercase tracking-wider ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
            Quick Access
          </h3>
          <div className={`flex-1 h-px ${isDark ? 'bg-slate-700' : 'bg-slate-200'}`}></div>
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
      </div>

      {/* Unified Activity Timeline - Only show if there's activity */}
      {!isEmpty && activityItems.length > 0 && (
        <div className="transition-all duration-150">
          <Card padding="lg">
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