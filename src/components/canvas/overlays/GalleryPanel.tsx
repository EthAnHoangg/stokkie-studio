import React, { useState } from 'react';
import type { GalleryPanelProps } from '../types/ui';
import { ConfirmationModal } from './ConfirmationModal';

export const GalleryPanel: React.FC<GalleryPanelProps> = ({ isDark, open, onClose, images, onAddToCanvas, onDeleteImage }) => {
  const [deleteConfirmation, setDeleteConfirmation] = useState<{ imageId: string; prompt: string } | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Generate safe delete confirmation message
  const getDeleteMessage = () => {
    if (!deleteConfirmation) return '';
    const promptText = deleteConfirmation.prompt || 'this image';
    const truncatedPrompt = promptText.length > 50 ? promptText.slice(0, 50) + '...' : promptText;
    return `Are you sure you want to delete "${truncatedPrompt}"? This action cannot be undone.`;
  };

  const handleDeleteConfirm = async () => {
    if (!deleteConfirmation) return;

    setIsDeleting(true);
    try {
      await onDeleteImage(deleteConfirmation.imageId);
      // Close modal only after successful deletion
      setDeleteConfirmation(null);
    } catch (error) {
      console.error('Failed to delete image:', error);
      // Keep modal open on error so user can retry
    } finally {
      setIsDeleting(false);
    }
  };

  if (!open) return null;
  return (
    <div className={`fixed right-6 top-24 bottom-8 w-[400px] z-50 backdrop-blur-xl border rounded-3xl flex flex-col overflow-hidden shadow-2xl shadow-indigo-500/10 transition-all duration-300 ${isDark ? 'bg-slate-900/80 border-slate-700/50' : 'bg-white/80 border-slate-200/60'}`}>
      <div className={`p-6 border-b ${isDark ? 'border-white/5' : 'border-slate-100'}`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${isDark ? 'bg-indigo-600' : 'bg-indigo-500/10'}`}>
              <svg className={`w-4 h-4 ${isDark ? 'text-white' : 'text-indigo-600'}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                <circle cx="8.5" cy="8.5" r="1.5" />
                <polyline points="21,15 16,10 5,21" />
              </svg>
            </div>
            <div>
              <h3 className={`text-xl font-display font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>Generated Images</h3>
              <p className={`text-xs font-medium tracking-wide ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>{images.length} IMAGES CREATED</p>
            </div>
          </div>
          <button onClick={onClose} className={`p-2 rounded-full transition-all duration-200 ${isDark ? 'text-slate-400 hover:text-white hover:bg-white/10' : 'text-slate-400 hover:text-slate-900 hover:bg-slate-100'}`}>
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
            <div className={`w-16 h-16 rounded-full flex items-center justify-center mb-4 ${isDark ? 'bg-indigo-600/20' : 'bg-indigo-500/10'}`}>
              <svg className={`w-8 h-8 ${isDark ? 'text-indigo-400' : 'text-indigo-600'}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                <circle cx="8.5" cy="8.5" r="1.5" />
                <polyline points="21,15 16,10 5,21" />
              </svg>
            </div>
            <h4 className={`text-lg font-semibold mb-2 ${isDark ? 'text-white' : 'text-slate-900'}`}>No images generated yet</h4>
            <p className={`text-sm ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>Create your first AI-generated image above</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4">
            {images.map((image) => (
              <div key={image.id} className={`group relative rounded-2xl overflow-hidden border transition-all duration-300 ${isDark ? 'bg-slate-900/50 border-white/5 hover:border-indigo-500/50 hover:shadow-lg hover:shadow-indigo-500/10' : 'bg-white border-slate-100 hover:border-indigo-500/50 hover:shadow-lg hover:shadow-indigo-500/10'}`}>
                <div className="aspect-square relative">
                  <img src={`data:image/png;base64,${image.base64}`} alt={image.prompt} className="w-full h-full object-cover" />
                  <div className={`absolute inset-0 ${isDark ? 'bg-black/60' : 'bg-black/40'} opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-3`}>
                    <div className="text-center">
                      <button
                        onClick={() => onAddToCanvas({ id: image.id, base64: image.base64, prompt: image.prompt })}
                        className="w-12 h-12 rounded-full flex items-center justify-center mb-2 transition-colors bg-indigo-600 hover:bg-indigo-700 mx-auto"
                        title="Add to Canvas"
                      >
                        <svg className="w-6 h-6 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <line x1="12" y1="5" x2="12" y2="19" />
                          <line x1="5" y1="12" x2="19" y2="12" />
                        </svg>
                      </button>
                      <p className="text-xs text-white font-medium">Add</p>
                    </div>
                    <div className="text-center">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setDeleteConfirmation({ imageId: image.id, prompt: image.prompt });
                        }}
                        className="w-12 h-12 rounded-full flex items-center justify-center mb-2 transition-colors bg-red-600 hover:bg-red-700 mx-auto"
                        title="Delete Image"
                      >
                        <svg className="w-6 h-6 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <polyline points="3 6 5 6 21 6" />
                          <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                          <line x1="10" y1="11" x2="10" y2="17" />
                          <line x1="14" y1="11" x2="14" y2="17" />
                        </svg>
                      </button>
                      <p className="text-xs text-white font-medium">Delete</p>
                    </div>
                  </div>
                </div>
                <div className="p-3">
                  <p className={`text-sm font-medium line-clamp-2 mb-1 ${isDark ? 'text-white' : 'text-slate-900'}`} title={image.prompt}>{image.prompt}</p>
                  <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>{image.createdAt.toLocaleDateString()} at {image.createdAt.toLocaleTimeString()}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Confirmation Modal */}
      <ConfirmationModal
        isOpen={!!deleteConfirmation}
        isDark={isDark}
        title="Delete Generated Image?"
        message={getDeleteMessage()}
        confirmText="Delete"
        cancelText="Cancel"
        confirmVariant="danger"
        isLoading={isDeleting}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteConfirmation(null)}
      />
    </div>
  );
};

export default GalleryPanel;


