import React, { useMemo, useState, useEffect } from 'react';
import { kvGet, getManyImagesFromIDB } from '../../utils/idb';
import type { BatchImage, GeneratedImage } from '../../types';
import { PhotoIcon, SparklesIcon, WarningIcon, CheckIcon, QuestionMarkCircleIcon, UploadIcon } from '../common/icons';
import { Card, SectionHeader } from '../common/ui/Card';
import { StatCard } from '../common/ui/StatCard';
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
  generatedImages: GeneratedImage[];
  onNavigate?: (mode: 'dashboard' | 'canvas' | 'upload' | 'generate' | 'qa') => void;
}

export const Dashboard: React.FC<DashboardProps> = ({ batch, generatedImages, onNavigate }) => {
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
    const generatedErrors = generatedImages.filter(i => i.status === 'error').length;
    const errors = batchErrors + generatedErrors;
    const generated = generatedImages.filter(i => i.status === 'complete').length;
    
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
      errors: errors + canvasErrors, 
      generated: generated + canvasGallery 
    };
  }, [batch, generatedImages, canvasNodes, galleryImages]);

  const recentUploads = useMemo(() => {
    const uploadFromBatch = batch.slice(0, 6);
    const uploadFromCanvas = canvasNodes
      .filter((n: any) => (!n.parentId) && (n.type === 'image' || n.type === 'upload'))
      .slice(0, 6)
      .map((n: any) => ({
        id: n.id,
        file: {
          file: { name: n.prompt || 'Canvas Image' } as any,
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
    // Completed items from AI generator
    const fromGenerator = generatedImages.filter(i => i.status === 'complete').map(img => ({
      id: img.id,
      base64: img.base64,
      prompt: img.prompt,
      source: 'generator' as const,
      status: 'complete' as const
    }));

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

    // Merge with preference: live nodes first (to reflect processing), then explicit gallery and generator
    return [...fromCanvasNodes, ...fromCanvasGallery, ...fromGenerator].slice(0, 6);
  }, [generatedImages, galleryImages, canvasNodes, nodeImageMap, galleryImageMap]);

  return (
    <div className="space-y-6">
      {/* Hero Section */}
      <div className={`bg-gradient-to-r rounded-2xl p-6 backdrop-blur-sm ${isDark ? 'from-indigo-600/20 to-purple-600/20 border border-indigo-500/30' : 'from-indigo-100 to-purple-100 border border-indigo-300'}`}>
        <div className="flex items-start justify-between">
          <div>
            <h2 className={`text-3xl font-bold mb-2 ${isDark ? 'text-white' : 'text-slate-900'}`}>Welcome to VisionCraft AI</h2>
            <p className={`max-w-2xl ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
              Transform your images into professional stock photography with AI-powered analysis, enhancement, and generation tools.
            </p>
          </div>
          <div className="hidden md:flex gap-3">
            <button 
              onClick={() => onNavigate && onNavigate('canvas')} 
              className="flex items-center gap-2 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white font-semibold px-5 py-2.5 rounded-lg transition-all shadow-lg hover:shadow-xl"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/>
                <path d="M3 9h18"/>
                <path d="M9 21V9"/>
              </svg>
              Creative Canvas
            </button>
            <button 
              onClick={() => onNavigate && onNavigate('upload')} 
              className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold px-5 py-2.5 rounded-lg transition-all shadow-lg hover:shadow-xl"
            >
              <UploadIcon className="w-4 h-4" />
              Analyze
            </button>
          </div>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <StatCard 
          label="Total Images" 
          value={stats.total} 
          icon={<PhotoIcon className="w-5 h-5" />}
        />
        <StatCard 
          label="Processed" 
          value={<span className="text-emerald-400">{stats.processed}</span>} 
          icon={<CheckIcon className="w-5 h-5" />}
        />
        <StatCard 
          label="In Progress" 
          value={<span className="text-indigo-400">{stats.processing}</span>} 
          icon={
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none">
              <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2"/>
              <path d="M12 2a10 10 0 0 1 10 10" stroke="currentColor" strokeWidth="2"/>
            </svg>
          }
        />
        <StatCard 
          label="Pending" 
          value={stats.pending} 
          icon={
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none">
              <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2"/>
              <path d="M12 8v5l3 3" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
            </svg>
          }
        />
        <StatCard 
          label="Errors" 
          value={<span className="text-red-400">{stats.errors}</span>} 
          icon={<WarningIcon className="w-5 h-5" />}
        />
        <StatCard 
          label="Generated" 
          value={<span className="text-fuchsia-400">{stats.generated}</span>} 
          icon={<SparklesIcon className="w-5 h-5" />}
        />
      </div>

      {/* Start Your Creative Workflow Section */}
      <Card padding="lg">
        <SectionHeader 
          title="Start Your Creative Workflow" 
          icon={<SparklesIcon className="w-5 h-5 text-purple-400" />}
        />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <button 
            onClick={() => onNavigate && onNavigate('upload')}
            className={`flex items-center justify-center gap-4 p-8 rounded-xl transition-all shadow-lg hover:shadow-xl bg-gradient-to-br from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 group`}
          >
            <div className="w-14 h-14 rounded-full bg-white/20 flex items-center justify-center group-hover:scale-110 transition-transform">
              <UploadIcon className="w-7 h-7 text-white" />
            </div>
            <div className="text-left">
              <h3 className="text-xl font-bold text-white mb-1">Upload & Analyze</h3>
              <p className="text-sm text-purple-100">Get AI-powered insights and enhance your images</p>
            </div>
          </button>

          <button 
            onClick={() => onNavigate && onNavigate('generate')}
            className={`flex items-center justify-center gap-4 p-8 rounded-xl transition-all shadow-lg hover:shadow-xl bg-gradient-to-br from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 group`}
          >
            <div className="w-14 h-14 rounded-full bg-white/20 flex items-center justify-center group-hover:scale-110 transition-transform">
              <SparklesIcon className="w-7 h-7 text-white" />
            </div>
            <div className="text-left">
              <h3 className="text-xl font-bold text-white mb-1">Generate with AI</h3>
              <p className="text-sm text-purple-100">Create stunning images from text prompts</p>
            </div>
          </button>
        </div>
      </Card>

      {/* Recent Activity Grid - Only show if there's content */}
      {(recentUploads.length > 0 || recentGenerated.length > 0) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Recent Uploads */}
          {recentUploads.length > 0 && (
            <Card hover padding="lg">
              <SectionHeader 
                title="Recent Uploads" 
                icon={<PhotoIcon className="w-5 h-5 text-indigo-400" />}
                right={
                <button 
                  onClick={() => onNavigate && onNavigate('upload')} 
                  className={`text-sm font-medium transition-colors ${isDark ? 'text-indigo-400 hover:text-indigo-300' : 'text-indigo-600 hover:text-indigo-700'}`}
                >
                  View all →
                </button>
                } 
              />
              <div className="grid grid-cols-3 gap-3">
                {recentUploads.map(img => (
                  <div key={img.id} className={`relative aspect-square rounded-lg overflow-hidden border transition-all group ${isDark ? 'border-slate-700/50 hover:border-slate-600' : 'border-slate-300 hover:border-slate-400'}`}>
                    {img.file.previewUrl
                      ? <img src={img.file.previewUrl} alt={img.file.file.name} className="w-full h-full object-cover"/>
                      : <div className={`w-full h-full ${isDark ? 'bg-slate-800' : 'bg-slate-200'}`} />}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent opacity-0 group-hover:opacity-100 transition-opacity">
                      <div className="absolute bottom-2 left-2 right-2">
                        <p className="text-xs text-white font-medium truncate">{img.file.file.name}</p>
                      </div>
                    </div>
                    {img.status === 'complete' && (
                      <div className="absolute top-2 right-2 w-5 h-5 rounded-full bg-green-500 border-2 border-white flex items-center justify-center">
                        <CheckIcon className="w-3 h-3 text-white" />
                      </div>
                    )}
                    {img.status === 'error' && (
                      <div className="absolute top-2 right-2 w-5 h-5 rounded-full bg-red-500 border-2 border-white flex items-center justify-center">
                        <WarningIcon className="w-3 h-3 text-white" />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </Card>
          )}

          {/* Recent Generates */}
          {recentGenerated.length > 0 && (
            <Card hover padding="lg">
              <SectionHeader 
                title="Recent Generations" 
                icon={<SparklesIcon className="w-5 h-5 text-purple-400" />}
                right={
                <button 
                  onClick={() => onNavigate && onNavigate('generate')} 
                  className={`text-sm font-medium transition-colors ${isDark ? 'text-purple-400 hover:text-purple-300' : 'text-purple-600 hover:text-purple-700'}`}
                >
                  Open generator →
                </button>
                } 
              />
              <div className="grid grid-cols-3 gap-3">
                {recentGenerated.map(img => (
                  <div key={img.id} className={`relative aspect-square rounded-lg overflow-hidden border transition-all group ${isDark ? 'border-slate-700/50 hover:border-slate-600' : 'border-slate-300 hover:border-slate-400'}`}>
                    {img.base64
                      ? <img src={`data:image/png;base64,${img.base64}`} alt={img.prompt} className="w-full h-full object-cover"/>
                      : <div className={`w-full h-full ${isDark ? 'bg-slate-800' : 'bg-slate-200'}`} />}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent opacity-0 group-hover:opacity-100 transition-opacity">
                      <div className="absolute bottom-2 left-2 right-2">
                        <p className="text-xs text-white font-medium line-clamp-2">{img.prompt}</p>
                        {img.source === 'canvas' && (
                          <span className="inline-block mt-1 px-2 py-0.5 bg-indigo-600 text-white text-xs rounded">Canvas</span>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      )}

      {/* Quick Actions */}
      <Card padding="lg">
        <SectionHeader title="Quick Actions" icon={<TrendingUpIcon className="w-5 h-5 text-cyan-400" />} />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <button 
            onClick={() => onNavigate && onNavigate('canvas')}
            className={`flex items-start gap-4 p-4 rounded-lg transition-all text-left group ${isDark ? 'bg-slate-700/30 hover:bg-slate-700/50 border border-slate-600/50 hover:border-slate-500' : 'bg-slate-100 hover:bg-slate-200 border border-slate-300 hover:border-slate-400'}`}
          >
            <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-purple-600 to-indigo-600 flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
              <svg className="w-6 h-6 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/>
                <path d="M3 9h18"/>
                <path d="M9 21V9"/>
              </svg>
            </div>
            <div className="flex-1">
              <h4 className={`font-semibold mb-1 ${isDark ? 'text-slate-100' : 'text-slate-900'}`}>Creative Canvas</h4>
              <p className={`text-sm ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>Unified workspace for AI creation</p>
            </div>
          </button>

          <button 
            onClick={() => onNavigate && onNavigate('upload')}
            className={`flex items-start gap-4 p-4 rounded-lg transition-all text-left group ${isDark ? 'bg-slate-700/30 hover:bg-slate-700/50 border border-slate-600/50 hover:border-slate-500' : 'bg-slate-100 hover:bg-slate-200 border border-slate-300 hover:border-slate-400'}`}
          >
            <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-purple-600 to-indigo-600 flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
              <UploadIcon className="w-6 h-6 text-white" />
            </div>
            <div className="flex-1">
              <h4 className={`font-semibold mb-1 ${isDark ? 'text-slate-100' : 'text-slate-900'}`}>Analyze & Enhance</h4>
              <p className={`text-sm ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>Get AI feedback and enhance your images</p>
            </div>
          </button>

          <button 
            onClick={() => onNavigate && onNavigate('generate')}
            className={`flex items-start gap-4 p-4 rounded-lg transition-all text-left group ${isDark ? 'bg-slate-700/30 hover:bg-slate-700/50 border border-slate-600/50 hover:border-slate-500' : 'bg-slate-100 hover:bg-slate-200 border border-slate-300 hover:border-slate-400'}`}
          >
            <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-purple-600 to-indigo-600 flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
              <SparklesIcon className="w-6 h-6 text-white" />
            </div>
            <div className="flex-1">
              <h4 className={`font-semibold mb-1 ${isDark ? 'text-slate-100' : 'text-slate-900'}`}>AI Generator</h4>
              <p className={`text-sm ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>Create images from text, style, or variations</p>
            </div>
          </button>

          <button 
            onClick={() => onNavigate && onNavigate('qa')}
            className={`flex items-start gap-4 p-4 rounded-lg transition-all text-left group ${isDark ? 'bg-slate-700/30 hover:bg-slate-700/50 border border-slate-600/50 hover:border-slate-500' : 'bg-slate-100 hover:bg-slate-200 border border-slate-300 hover:border-slate-400'}`}
          >
            <div className="w-12 h-12 rounded-lg bg-emerald-600 flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
              <QuestionMarkCircleIcon className="w-6 h-6 text-white" />
            </div>
            <div className="flex-1">
              <h4 className={`font-semibold mb-1 ${isDark ? 'text-slate-100' : 'text-slate-900'}`}>AI Support</h4>
              <p className={`text-sm ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>Get expert help with stock photography</p>
            </div>
          </button>
        </div>
      </Card>
    </div>
  );
};