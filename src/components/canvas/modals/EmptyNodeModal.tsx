import React from 'react';
import { UploadIcon, SparklesIcon } from '../../common/icons';

interface EmptyNodeModalProps {
  isOpen: boolean;
  isDark: boolean;
  onClose: () => void;
  onUpload: (file: File) => void;
  onOpenGenerate: () => void;
}

export const EmptyNodeModal: React.FC<EmptyNodeModalProps> = ({ isOpen, isDark, onClose, onUpload, onOpenGenerate }) => {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
      <div className={`${isDark ? 'bg-gradient-to-br from-slate-800 to-slate-900 border border-slate-700' : 'bg-white border border-slate-300'} rounded-2xl shadow-2xl max-w-md w-full mx-4 overflow-hidden`}>
        <div className={`p-6 border-b ${isDark ? 'border-slate-700' : 'border-slate-300'}`}>
          <h3 className={`${isDark ? 'text-white' : 'text-slate-900'} text-2xl font-bold mb-2`}>Add Content to Node</h3>
          <p className={`${isDark ? 'text-slate-400' : 'text-slate-600'}`}>Choose how you want to fill this node</p>
        </div>

        <div className="p-6 space-y-3">
          <label htmlFor="empty-node-upload" className={`${isDark ? 'border-slate-700 bg-slate-800/50 hover:border-blue-500 hover:bg-blue-500/10' : 'border-slate-300 bg-slate-100 hover:border-blue-500 hover:bg-blue-50'} block p-6 rounded-lg border-2 cursor-pointer transition-all group`}>
            <div className="flex items-center gap-4">
              <div className={`${isDark ? 'bg-blue-500/20 group-hover:bg-blue-500/30' : 'bg-blue-500/10 group-hover:bg-blue-500/20'} w-12 h-12 rounded-lg flex items-center justify-center transition-colors`}>
                <UploadIcon className={`${isDark ? 'text-blue-400' : 'text-blue-600'} w-6 h-6`} />
              </div>
              <div>
                <h4 className={`${isDark ? 'text-white' : 'text-slate-900'} text-lg font-semibold`}>Upload Image</h4>
                <p className={`${isDark ? 'text-slate-400' : 'text-slate-600'} text-sm`}>Choose an image from your computer</p>
              </div>
            </div>
            <input id="empty-node-upload" type="file" accept="image/*" className="hidden" onChange={(e) => { const file = e.target.files?.[0]; if (file) { onUpload(file); e.target.value = ''; } }} />
          </label>

          <button onClick={onOpenGenerate} className={`${isDark ? 'border-slate-700 bg-slate-800/50 hover:border-purple-500 hover:bg-purple-500/10' : 'border-slate-300 bg-slate-100 hover:border-purple-500 hover:bg-purple-50'} w-full p-6 rounded-lg border-2 transition-all group text-left`}>
            <div className="flex items-center gap-4">
              <div className={`${isDark ? 'bg-purple-500/20 group-hover:bg-purple-500/30' : 'bg-purple-500/10 group-hover:bg-purple-500/20'} w-12 h-12 rounded-lg flex items-center justify-center transition-colors`}>
                <SparklesIcon className={`${isDark ? 'text-purple-400' : 'text-purple-600'} w-6 h-6`} />
              </div>
              <div>
                <h4 className={`${isDark ? 'text-white' : 'text-slate-900'} text-lg font-semibold`}>Generate from Text</h4>
                <p className={`${isDark ? 'text-slate-400' : 'text-slate-600'} text-sm`}>Create an image using AI description</p>
              </div>
            </div>
          </button>
        </div>

        <div className={`${isDark ? 'border-slate-700 bg-slate-900/50' : 'border-slate-300 bg-slate-50'} p-6 border-t`}>
          <button onClick={onClose} className={`${isDark ? 'text-slate-300 bg-slate-700 hover:bg-slate-600' : 'text-slate-700 bg-slate-200 hover:bg-slate-300'} w-full px-6 py-2.5 text-sm font-medium rounded-lg transition-colors`}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
};

export default EmptyNodeModal;


