import React, { useMemo } from 'react';
import type { BatchImage, GeneratedImage } from '../../types';
import { PhotoIcon, SparklesIcon, WarningIcon, CheckIcon, QuestionMarkCircleIcon, UploadIcon } from '../common/icons';
import { Card, SectionHeader } from '../common/ui/Card';
import { StatCard } from '../common/ui/StatCard';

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
  onNavigate?: (mode: 'dashboard' | 'upload' | 'generate' | 'qa') => void;
}

export const Dashboard: React.FC<DashboardProps> = ({ batch, generatedImages, onNavigate }) => {
  const stats = useMemo(() => {
    const total = batch.length;
    const processed = batch.filter(i => i.status === 'complete').length;
    const processing = batch.filter(i => i.status === 'processing').length;
    const pending = batch.filter(i => i.status === 'idle').length;
    const batchErrors = batch.filter(i => i.status === 'error').length;
    const generatedErrors = generatedImages.filter(i => i.status === 'error').length;
    const errors = batchErrors + generatedErrors;
    const generated = generatedImages.filter(i => i.status === 'complete').length;
    return { total, processed, processing, pending, errors, generated };
  }, [batch, generatedImages]);

  const recentUploads = useMemo(() => batch.slice(0, 6), [batch]);
  const recentGenerated = useMemo(() => generatedImages.filter(i => i.status === 'complete').slice(0, 6), [generatedImages]);

  return (
    <div className="space-y-6">
      {/* Hero Section */}
      <div className="bg-gradient-to-r from-indigo-600/20 to-purple-600/20 border border-indigo-500/30 rounded-2xl p-8 backdrop-blur-sm">
        <div className="flex items-start justify-between">
          <div>
            <h2 className="text-3xl font-bold text-white mb-2">Welcome to VisionCraft AI</h2>
            <p className="text-slate-300 max-w-2xl">
              Transform your images into professional stock photography with AI-powered analysis, enhancement, and generation tools.
            </p>
          </div>
          <div className="hidden md:flex gap-3">
            <button 
              onClick={() => onNavigate && onNavigate('upload')} 
              className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold px-5 py-2.5 rounded-lg transition-all shadow-lg hover:shadow-xl"
            >
              <UploadIcon className="w-4 h-4" />
              Upload Images
            </button>
            <button 
              onClick={() => onNavigate && onNavigate('generate')} 
              className="flex items-center gap-2 bg-purple-600 hover:bg-purple-700 text-white font-semibold px-5 py-2.5 rounded-lg transition-all shadow-lg hover:shadow-xl"
            >
              <SparklesIcon className="w-4 h-4" />
              Generate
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

      {/* Recent Activity Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Uploads */}
        <Card hover padding="lg">
          <SectionHeader 
            title="Recent Uploads" 
            icon={<PhotoIcon className="w-5 h-5 text-indigo-400" />}
            right={
              <button 
                onClick={() => onNavigate && onNavigate('upload')} 
                className="text-sm text-indigo-400 hover:text-indigo-300 font-medium transition-colors"
              >
                View all →
              </button>
            } 
          />
          <div className="grid grid-cols-3 gap-3">
            {recentUploads.length === 0 ? (
              <div className="col-span-3 text-center py-12">
                <div className="w-16 h-16 mx-auto mb-3 rounded-full bg-slate-700/50 flex items-center justify-center">
                  <PhotoIcon className="w-8 h-8 text-slate-500" />
                </div>
                <p className="text-slate-400 text-sm mb-3">No uploads yet</p>
                <button 
                  onClick={() => onNavigate && onNavigate('upload')} 
                  className="inline-flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white font-medium px-4 py-2 rounded-lg transition-all"
                >
                  <UploadIcon className="w-4 h-4" />
                  Upload First Image
                </button>
              </div>
            ) : (
              recentUploads.map(img => (
                <div key={img.id} className="relative aspect-square rounded-lg overflow-hidden border border-slate-700/50 hover:border-slate-600 transition-all group">
                  <img src={img.file.previewUrl} alt={img.file.file.name} className="w-full h-full object-cover"/>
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
              ))
            )}
          </div>
        </Card>

        {/* Recent Generates */}
        <Card hover padding="lg">
          <SectionHeader 
            title="Recent Generations" 
            icon={<SparklesIcon className="w-5 h-5 text-purple-400" />}
            right={
              <button 
                onClick={() => onNavigate && onNavigate('generate')} 
                className="text-sm text-purple-400 hover:text-purple-300 font-medium transition-colors"
              >
                Open generator →
              </button>
            } 
          />
          <div className="grid grid-cols-3 gap-3">
            {recentGenerated.length === 0 ? (
              <div className="col-span-3 text-center py-12">
                <div className="w-16 h-16 mx-auto mb-3 rounded-full bg-slate-700/50 flex items-center justify-center">
                  <SparklesIcon className="w-8 h-8 text-slate-500" />
                </div>
                <p className="text-slate-400 text-sm mb-3">No AI images yet</p>
                <button 
                  onClick={() => onNavigate && onNavigate('generate')} 
                  className="inline-flex items-center gap-2 bg-purple-600 hover:bg-purple-700 text-white font-medium px-4 py-2 rounded-lg transition-all"
                >
                  <SparklesIcon className="w-4 h-4" />
                  Create with AI
                </button>
              </div>
            ) : (
              recentGenerated.map(img => (
                <div key={img.id} className="relative aspect-square rounded-lg overflow-hidden border border-slate-700/50 hover:border-slate-600 transition-all group">
                  <img src={`data:image/png;base64,${img.base64}`} alt={img.prompt} className="w-full h-full object-cover"/>
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent opacity-0 group-hover:opacity-100 transition-opacity">
                    <div className="absolute bottom-2 left-2 right-2">
                      <p className="text-xs text-white font-medium line-clamp-2">{img.prompt}</p>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>

      {/* Quick Actions */}
      <Card padding="lg">
        <SectionHeader title="Quick Actions" icon={<TrendingUpIcon className="w-5 h-5 text-cyan-400" />} />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <button 
            onClick={() => onNavigate && onNavigate('upload')}
            className="flex items-start gap-4 p-4 bg-slate-700/30 hover:bg-slate-700/50 border border-slate-600/50 hover:border-slate-500 rounded-lg transition-all text-left group"
          >
            <div className="w-12 h-12 rounded-lg bg-indigo-600/20 flex items-center justify-center group-hover:bg-indigo-600/30 transition-all">
              <UploadIcon className="w-6 h-6 text-indigo-400" />
            </div>
            <div className="flex-1">
              <h4 className="text-slate-100 font-semibold mb-1">Analyze & Enhance</h4>
              <p className="text-slate-400 text-sm">Get AI feedback and enhance your images</p>
            </div>
          </button>

          <button 
            onClick={() => onNavigate && onNavigate('generate')}
            className="flex items-start gap-4 p-4 bg-slate-700/30 hover:bg-slate-700/50 border border-slate-600/50 hover:border-slate-500 rounded-lg transition-all text-left group"
          >
            <div className="w-12 h-12 rounded-lg bg-purple-600/20 flex items-center justify-center group-hover:bg-purple-600/30 transition-all">
              <SparklesIcon className="w-6 h-6 text-purple-400" />
            </div>
            <div className="flex-1">
              <h4 className="text-slate-100 font-semibold mb-1">AI Generator</h4>
              <p className="text-slate-400 text-sm">Create images from text, style, or variations</p>
            </div>
          </button>

          <button 
            onClick={() => onNavigate && onNavigate('qa')}
            className="flex items-start gap-4 p-4 bg-slate-700/30 hover:bg-slate-700/50 border border-slate-600/50 hover:border-slate-500 rounded-lg transition-all text-left group"
          >
            <div className="w-12 h-12 rounded-lg bg-emerald-600/20 flex items-center justify-center group-hover:bg-emerald-600/30 transition-all">
              <QuestionMarkCircleIcon className="w-6 h-6 text-emerald-400" />
            </div>
            <div className="flex-1">
              <h4 className="text-slate-100 font-semibold mb-1">AI Support</h4>
              <p className="text-slate-400 text-sm">Get expert help with stock photography</p>
            </div>
          </button>
        </div>
      </Card>
    </div>
  );
};