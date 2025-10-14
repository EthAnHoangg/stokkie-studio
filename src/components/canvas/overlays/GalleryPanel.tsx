import React from 'react';
import type { GalleryPanelProps } from '../types/ui';

export const GalleryPanel: React.FC<GalleryPanelProps> = ({ isDark, open, onClose, images, onAddToCanvas }) => {
  if (!open) return null;
  return (
    <div className={`fixed right-4 top-24 bottom-8 w-[380px] z-50 bg-slate-900/95 backdrop-blur-xl border border-slate-700/50 rounded-xl flex flex-col overflow-hidden shadow-2xl`}>
      <div className="p-6 border-b border-slate-700/50">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center">
              <svg className="w-4 h-4 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/>
                <circle cx="8.5" cy="8.5" r="1.5"/>
                <polyline points="21,15 16,10 5,21"/>
              </svg>
            </div>
            <div>
              <h3 className="text-xl font-bold text-white">Generated Images</h3>
              <p className="text-sm text-slate-400">{images.length} images created</p>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white transition-colors">
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto p-6">
        {images.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <div className="w-16 h-16 bg-indigo-600/20 rounded-full flex items-center justify-center mb-4">
              <svg className="w-8 h-8 text-indigo-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/>
                <circle cx="8.5" cy="8.5" r="1.5"/>
                <polyline points="21,15 16,10 5,21"/>
              </svg>
            </div>
            <h4 className="text-lg font-semibold text-white mb-2">No images generated yet</h4>
            <p className="text-sm text-slate-400">Create your first AI-generated image above</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4">
            {images.map((image) => (
              <div key={image.id} className="group relative bg-slate-800/50 rounded-xl overflow-hidden border border-slate-700/50 hover:border-indigo-500/50 transition-all">
                <div className="aspect-square relative">
                  <img src={`data:image/png;base64,${image.base64}`} alt={image.prompt} className="w-full h-full object-cover" />
                  <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <div className="text-center p-4">
                      <button
                        onClick={() => onAddToCanvas({ id: image.id, base64: image.base64, prompt: image.prompt })}
                        className="w-12 h-12 bg-indigo-600 hover:bg-indigo-700 rounded-full flex items-center justify-center mb-2 transition-colors"
                        title="Add to Canvas"
                      >
                        <svg className="w-6 h-6 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <line x1="12" y1="5" x2="12" y2="19" />
                          <line x1="5" y1="12" x2="19" y2="12" />
                        </svg>
                      </button>
                      <p className="text-xs text-white font-medium">Add to Canvas</p>
                    </div>
                  </div>
                </div>
                <div className="p-3">
                  <p className="text-sm text-white font-medium line-clamp-2 mb-1" title={image.prompt}>{image.prompt}</p>
                  <p className="text-xs text-slate-400">{image.createdAt.toLocaleDateString()} at {image.createdAt.toLocaleTimeString()}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default GalleryPanel;


