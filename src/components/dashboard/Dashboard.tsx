import React, { useMemo, useState, useEffect } from 'react';
import { kvGet, getManyImagesFromIDB } from '../../utils/idb';
import type { BatchImage } from '../../types';
import { PhotoIcon, SparklesIcon, WarningIcon, CheckIcon, QuestionMarkCircleIcon, UploadIcon, SparklesPhotoIcon} from '../common/icons';
import { Card, SectionHeader } from '../common/ui/Card';
import { StatCard } from '../common/ui/StatCard';
import { ActivityTimeline } from './ActivityTimeline';
import { NavigationCard } from './NavigationCard';
import { useTheme } from '../../contexts/ThemeContext';

// TrendingUpIcon component
const TrendingUpIcon: React.FC<{className?: string}> = ({className}) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <polyline points="23 6 13.5 15.5 8.5 10.5 1 18" />
    <polyline points="17 6 23 6 23 12" />
  </svg>
);

interface DashboardProps {
  batch: BatchImage[];
  onNavigate?: (mode: 'dashboard' | 'canvas' | 'workspace' | 'qa') => void;
}

export const Dashboard: React.FC<DashboardProps> = ({ batch, onNavigate }) => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  
  // Read canvas data from localStorage
  const [canvasNodes, setCanvasNodes] = useState<any[]>([]);
  const [galleryImages, setGalleryImages] = useState<any[]>([]);
  const [nodeImageMap, setNodeImageMap] = useState<Record<string, string>>({});
  const [galleryImageMap, setGalleryImageMap] = useState<Record<string, string>>({});

  useEffect(() => {
    let cancelled = false;
    const loadCanvasData = async () => {
      try {
        const [nodes, gallery] = await Promise.all([
          kvGet<any[]>('canvas-nodes'),
          kvGet<any[]>('canvas-gallery')
        ]);
        if (cancelled) return;
        if (nodes) setCanvasNodes(nodes);
        if (gallery) setGalleryImages(gallery);

        // Hydrate images from IDB image store for both nodes and gallery
        const nodeIds = (nodes || [])
          .filter((n: any) => ['image', 'generate', 'enhance', 'inpaint', 'upload'].includes(n.type))
          .map((n: any) => n.id);
        const galleryIds = (gallery || []).map((g: any) => g.id);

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
        setNodeImageMap(nodeMap);
        setGalleryImageMap(galMap);
      } catch (err) {
        console.error('Failed to load canvas data:', err);
      }
    };

    loadCanvasData();
    const interval = setInterval(loadCanvasData, 2000);
    return () => { cancelled = true; clearInterval(interval); };
  }, []);

  const stats = useMemo(() => {
    const total = batch.length;
    const processed = batch.filter(i => i.status === 'complete').length;
    const processing = batch.filter(i => i.status === 'processing').length;
    const pending = batch.filter(i => i.status === 'idle').length;
    const batchErrors = batch.filter(i => i.status === 'error').length;

    // Add canvas statistics
    const canvasImages = canvasNodes.filter(n => n.type === 'image' && n.status === 'complete').length;
    const canvasProcessing = canvasNodes.filter(n => n.status === 'processing').length;
    const canvasErrors = canvasNodes.filter(n => n.status === 'error').length;
    const canvasGallery = galleryImages.length;

    return {
      total: total + canvasImages,
      processed: processed + canvasImages,
      processing: processing + canvasProcessing,
      pending,
      errors: batchErrors + canvasErrors,
      generated: canvasGallery
    };
  }, [batch, canvasNodes, galleryImages]);

  const recentUploads = useMemo(() => {
    const uploadFromBatch = batch.slice(0, 6);
    const uploadFromCanvas = canvasNodes
      .filter((n: any) => (!n.parentId) && (n.type === 'image' || n.type === 'upload'))
      .slice(0, 6)
      .map((n: any) => ({
        id: n.id,
        file: {
          file: { name: n.prompt || 'Canvas Image' } as any,
          base64: n.imageData || nodeImageMap[n.id],
          mimeType: n.mimeType || 'image/png',
          // Only provide a previewUrl if we actually have base64; otherwise leave undefined
          previewUrl: (n.imageData || nodeImageMap[n.id])
            ? `data:${n.mimeType || 'image/png'};base64,${n.imageData || nodeImageMap[n.id]}`
            : undefined
        },
        status: 'complete'
      }));
    return [...uploadFromCanvas, ...uploadFromBatch].slice(0, 6);
  }, [batch, canvasNodes, nodeImageMap]);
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
      .filter((n: any) => (['generate', 'enhance', 'inpaint'].includes(n.type)) || (!!n.parentId))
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
      const key = item.base64 || `id:${item.id}`;
      if (key && !seen.has(key)) {
        seen.add(key);
        deduped.push(item);
      }
    }
    return deduped.slice(0, 6);
  }, [galleryImages, canvasNodes, nodeImageMap, galleryImageMap]);

  // Unified activity timeline
  const activityItems = useMemo(() => {
    const allActivities: any[] = [];

    // Add recent uploads
    recentUploads.forEach(img => {
      allActivities.push({
        id: img.id,
        type: 'upload' as const,
        title: img.file.file.name,
        timestamp: 'Recently',
        // Use base64 data URL instead of blob URL to avoid ERR_FILE_NOT_FOUND when switching projects
        thumbnail: img.file.base64 ? `data:${img.file.mimeType || 'image/png'};base64,${img.file.base64}` : img.file.previewUrl,
        status: img.status
      });
    });

    // Add recent generations
    recentGenerated.forEach(img => {
      allActivities.push({
        id: img.id,
        type: img.source === 'canvas' ? 'generate' : 'enhance' as 'generate' | 'enhance',
        title: img.prompt,
        timestamp: 'Recently',
        thumbnail: img.base64 ? `data:image/png;base64,${img.base64}` : undefined,
        status: img.status
      });
    });

    return allActivities.slice(0, 8);
  }, [recentUploads, recentGenerated]);

  // Smart CTA based on user state
  const primaryAction = useMemo(() => {
    if (batch.length === 0 && canvasNodes.length === 0) {
      return {
        label: 'Start Creating',
        subtitle: 'Begin your creative journey',
        mode: 'canvas' as const,
        icon: <SparklesIcon className="w-5 h-5" />
      };
    }
    if (stats.pending > 0) {
      return {
        label: `Analyze ${stats.pending} Image${stats.pending > 1 ? 's' : ''}`,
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
  }, [batch.length, canvasNodes.length, stats.pending]);

  const successRate = stats.total > 0 ? Math.round((stats.processed / stats.total) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Hero Section - Condensed with Smart CTA */}
      <div className={`rounded-2xl p-6 backdrop-blur-sm border ${isDark ? 'bg-gradient-to-r from-indigo-600/10 to-purple-600/10 border-indigo-500/20' : 'bg-gradient-to-r from-indigo-50 to-purple-50 border-indigo-200'}`}>
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex-1">
            <h2 className={`text-2xl font-bold mb-2 ${isDark ? 'text-white' : 'text-slate-900'}`}>
              Welcome back to Stokkie
            </h2>
            <p className={`text-sm mb-3 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
              AI-powered tools for professional stock photography
            </p>

            {/* Inline Quick Stats */}
            <div className="flex items-center gap-4 text-sm">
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
              {stats.generated > 0 && (
                <div className="flex items-center gap-1.5">
                  <div className="w-2 h-2 rounded-full bg-purple-400"></div>
                  <span className={isDark ? 'text-slate-300' : 'text-slate-700'}>
                    {stats.generated} Generated
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Smart Primary CTA */}
          <button
            onClick={() => onNavigate && onNavigate(primaryAction.mode)}
            className="flex items-center gap-3 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white font-semibold px-6 py-3 rounded-xl transition-all shadow-lg hover:shadow-xl group"
          >
            {primaryAction.icon}
            <div className="text-left">
              <div className="font-bold">{primaryAction.label}</div>
              <div className="text-xs text-indigo-100">{primaryAction.subtitle}</div>
            </div>
            <svg className="w-4 h-4 group-hover:translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </button>
        </div>
      </div>

      {/* Key Metrics - Visual Hierarchy */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* PRIMARY METRIC - Large */}
        <div className="col-span-2 lg:col-span-1">
          <StatCard
            size="large"
            label="Total Processed"
            value={stats.processed}
            subtitle={`${stats.total} total images`}
            icon={<CheckIcon className="w-5 h-5" />}
            color="emerald"
            progress={stats.total > 0 ? (stats.processed / stats.total) * 100 : 0}
            onClick={() => onNavigate && onNavigate('workspace')}
          />
        </div>

        {/* SECONDARY METRICS - Compact */}
        <StatCard
          label="In Progress"
          value={stats.processing}
          icon={
            <svg className="w-5 h-5" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M11 16a2 2 0 1 1 0 4a2 2 0 0 1 0-4Zm-6.259-3a2.5 2.5 0 1 1 0 5a2.5 2.5 0 0 1 0-5Zm11.578.5a2 2 0 1 1 0 4a2 2 0 0 1 0-4ZM18.5 9.319a1.5 1.5 0 1 1 0 3a1.5 1.5 0 0 1 0-3ZM2.5 6a2.5 2.5 0 1 1 0 5a2.5 2.5 0 0 1 0-5Zm15.286-.793a1 1 0 1 1 0 2a1 1 0 0 1 0-2ZM8 0a3 3 0 1 1 0 6a3 3 0 0 1 0-6Zm7.5 3a.5.5 0 1 1 0 1a.5.5 0 0 1 0-1Z"/>
            </svg>
          }
          color="indigo"
          onClick={() => stats.processing > 0 && onNavigate && onNavigate('workspace')}
        />
        <StatCard
          label="Generated"
          value={stats.generated}
          icon={<SparklesPhotoIcon className="w-5 h-5" />}
          color="purple"
          onClick={() => stats.generated > 0 && onNavigate && onNavigate('canvas')}
        />
        <StatCard
          label="Success Rate"
          value={`${successRate}%`}
          subtitle={stats.errors > 0 ? `${stats.errors} errors` : 'All good'}
          icon={successRate >= 90 ? <CheckIcon className="w-5 h-5" /> : <WarningIcon className="w-5 h-5" />}
          color={successRate >= 90 ? 'emerald' : stats.errors > 0 ? 'red' : 'default'}
        />
      </div>

      {/* Navigation Cards - Unified Section */}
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
          stats={canvasNodes.length > 0 ? `${canvasNodes.length} project${canvasNodes.length > 1 ? 's' : ''}` : 'Start creating'}
          onClick={() => onNavigate && onNavigate('canvas')}
        />

        <NavigationCard
          title="Batch Analysis"
          description="Analyze multiple images at once with AI feedback and metadata"
          icon={<UploadIcon className="w-7 h-7" />}
          gradient="purple-pink"
          stats={stats.pending > 0 ? `${stats.pending} pending` : batch.length > 0 ? `${batch.length} image${batch.length > 1 ? 's' : ''}` : 'Upload images'}
          badge={stats.pending}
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

      {/* Unified Activity Timeline */}
      {activityItems.length > 0 && (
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
      )}

    </div>
  );
};