import React from 'react';
import { UploadIcon, SparklesIcon } from '../../common/icons';

interface EmptyNodeModalProps {
  isOpen: boolean;
  onUpload: (file: File) => void;
  onGenerate: () => void;
  onCancel: () => void;
}

export const EmptyNodeModal: React.FC<EmptyNodeModalProps> = ({
  isOpen,
  onUpload,
  onGenerate,
  onCancel
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="bg-gradient-to-br from-slate-800 to-slate-900 border border-slate-700 rounded-2xl shadow-2xl max-w-md w-full mx-4 overflow-hidden">
        <div className="p-6 border-b border-slate-700">
          <h3 className="text-2xl font-bold text-white mb-2">Add Content to Node</h3>
          <p className="text-slate-400">Choose how you want to fill this node</p>
        </div>
        
        <div className="p-6 space-y-3">
          {/* Upload Image Option */}
          <label
            htmlFor="empty-node-upload"
            className="block p-6 rounded-lg border-2 border-slate-700 bg-slate-800/50 hover:border-blue-500 hover:bg-blue-500/10 cursor-pointer transition-all group"
          >
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-lg bg-blue-500/20 flex items-center justify-center group-hover:bg-blue-500/30 transition-colors">
                <UploadIcon className="w-6 h-6 text-blue-400" />
              </div>
              <div>
                <h4 className="text-lg font-semibold text-white">Upload Image</h4>
                <p className="text-sm text-slate-400">Choose an image from your computer</p>
              </div>
            </div>
            <input
              id="empty-node-upload"
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  onUpload(file);
                  e.target.value = '';
                }
              }}
            />
          </label>

          {/* Generate from Text Option */}
          <button
            onClick={onGenerate}
            className="w-full p-6 rounded-lg border-2 border-slate-700 bg-slate-800/50 hover:border-purple-500 hover:bg-purple-500/10 transition-all group text-left"
          >
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-lg bg-purple-500/20 flex items-center justify-center group-hover:bg-purple-500/30 transition-colors">
                <SparklesIcon className="w-6 h-6 text-purple-400" />
              </div>
              <div>
                <h4 className="text-lg font-semibold text-white">Generate from Text</h4>
                <p className="text-sm text-slate-400">Create an image using AI description</p>
              </div>
            </div>
          </button>
        </div>
        
        <div className="p-6 border-t border-slate-700 bg-slate-900/50">
          <button
            onClick={onCancel}
            className="w-full px-6 py-2.5 text-sm font-medium text-slate-300 bg-slate-700 hover:bg-slate-600 rounded-lg transition-colors"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
};

