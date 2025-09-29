import React, { useMemo } from 'react';
import type { BatchImage, GeneratedImage } from '../types';
import { PhotoIcon, SparklesIcon, WarningIcon, CheckIcon } from './icons';

interface DashboardProps {
  batch: BatchImage[];
  generatedImages: GeneratedImage[];
}

export const Dashboard: React.FC<DashboardProps> = ({ batch, generatedImages }) => {
  const stats = useMemo(() => {
    const total = batch.length;
    const processed = batch.filter(i => i.status === 'complete').length;
    const processing = batch.filter(i => i.status === 'processing').length;
    const pending = batch.filter(i => i.status === 'idle').length;
    const errors = batch.filter(i => i.status === 'error').length;
    const generated = generatedImages.length;
    return { total, processed, processing, pending, errors, generated };
  }, [batch, generatedImages]);

  const recentUploads = useMemo(() => batch.slice(0, 6), [batch]);
  const recentGenerated = useMemo(() => generatedImages.slice(0, 6), [generatedImages]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-slate-100">Dashboard</h2>
          <p className="text-slate-400">Overview of your images and activity</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <div className="bg-black/20 border border-slate-700/70 rounded-xl p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-slate-400 text-sm">Total Images</span>
            <PhotoIcon className="w-5 h-5 text-sky-400" />
          </div>
          <div className="text-2xl font-extrabold text-slate-100">{stats.total}</div>
        </div>
        <div className="bg-black/20 border border-slate-700/70 rounded-xl p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-slate-400 text-sm">Processed</span>
            <CheckIcon className="w-5 h-5 text-emerald-400" />
          </div>
          <div className="text-2xl font-extrabold text-emerald-300">{stats.processed}</div>
        </div>
        <div className="bg-black/20 border border-slate-700/70 rounded-xl p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-slate-400 text-sm">In Progress</span>
            <SparklesIcon className="w-5 h-5 text-indigo-400" />
          </div>
          <div className="text-2xl font-extrabold text-indigo-300">{stats.processing}</div>
        </div>
        <div className="bg-black/20 border border-slate-700/70 rounded-xl p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-slate-400 text-sm">Pending</span>
            <PhotoIcon className="w-5 h-5 text-slate-400" />
          </div>
          <div className="text-2xl font-extrabold text-slate-200">{stats.pending}</div>
        </div>
        <div className="bg-black/20 border border-slate-700/70 rounded-xl p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-slate-400 text-sm">Errors</span>
            <WarningIcon className="w-5 h-5 text-red-400" />
          </div>
          <div className="text-2xl font-extrabold text-red-300">{stats.errors}</div>
        </div>
        <div className="bg-black/20 border border-slate-700/70 rounded-xl p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-slate-400 text-sm">Generated</span>
            <SparklesIcon className="w-5 h-5 text-fuchsia-400" />
          </div>
          <div className="text-2xl font-extrabold text-fuchsia-300">{stats.generated}</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-black/20 border border-slate-700/70 rounded-xl p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-lg font-semibold text-slate-100">Recent Uploads</h3>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            {recentUploads.length === 0 && (
              <p className="text-slate-400 text-sm">No uploads yet.</p>
            )}
            {recentUploads.map(img => (
              <div key={img.id} className="relative aspect-square rounded-lg overflow-hidden border border-slate-700/70">
                <img src={img.file.previewUrl} alt={img.file.file.name} className="w-full h-full object-cover"/>
              </div>
            ))}
          </div>
        </div>
        <div className="bg-black/20 border border-slate-700/70 rounded-xl p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-lg font-semibold text-slate-100">Recent Generates</h3>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            {recentGenerated.length === 0 && (
              <p className="text-slate-400 text-sm">No AI images yet.</p>
            )}
            {recentGenerated.map(img => (
              <div key={img.id} className="relative aspect-square rounded-lg overflow-hidden border border-slate-700/70">
                <img src={`data:image/png;base64,${img.base64}`} alt={img.prompt} className="w-full h-full object-cover"/>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};


